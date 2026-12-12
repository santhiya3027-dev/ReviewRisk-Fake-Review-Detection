"""Calibrate the restored DistilBERT on validation and report held-out metrics."""
import argparse
import json
import time
from pathlib import Path

import numpy as np
import pandas as pd
import torch
from scipy.optimize import minimize_scalar
from sklearn.metrics import (accuracy_score, balanced_accuracy_score, brier_score_loss,
                             classification_report, confusion_matrix, f1_score,
                             log_loss, precision_score, recall_score)

from ml.predict import _load_model, MODEL_PATH


def logits_for(texts, tokenizer, model, batch_size=32):
    all_logits = []
    model.eval()
    started = time.perf_counter()
    batches = (len(texts) + batch_size - 1) // batch_size
    with torch.no_grad():
        for batch_index, start in enumerate(range(0, len(texts), batch_size), start=1):
            batch = tokenizer(texts[start:start + batch_size], return_tensors="pt", padding=True,
                              truncation=True, max_length=128)
            all_logits.append(model(**batch).logits.cpu().numpy())
            if batch_index % 10 == 0 or batch_index == batches:
                print(f"Inference: {min(start + batch_size, len(texts))}/{len(texts)} reviews", flush=True)
    return np.concatenate(all_logits), time.perf_counter() - started


def calibrate_temperature(logits, labels):
    def objective(log_t):
        temp = np.exp(log_t)
        scaled = logits / temp
        scaled -= scaled.max(axis=1, keepdims=True)
        probs = np.exp(scaled)
        probs /= probs.sum(axis=1, keepdims=True)
        return log_loss(labels, probs, labels=[0, 1])
    result = minimize_scalar(objective, bounds=(-3, 3), method="bounded")
    return float(np.exp(result.x))


def thresholds_from_validation(probabilities, labels, seed=42):
    y = np.asarray(labels) == 0
    grid = np.unique(np.quantile(probabilities, np.linspace(0, 1, 61)))
    rng = np.random.default_rng(seed)
    values = []
    positive, negative = np.flatnonzero(y), np.flatnonzero(~y)
    for _ in range(100):
        indices = np.r_[rng.choice(positive, len(positive), replace=True),
                        rng.choice(negative, len(negative), replace=True)]
        sampled_probabilities, sampled_y = probabilities[indices], y[indices]
        tpr = (sampled_probabilities[sampled_y == 1][None, :] >= grid[:, None]).mean(axis=1)
        tnr = (sampled_probabilities[sampled_y == 0][None, :] < grid[:, None]).mean(axis=1)
        values.append(float(grid[int(np.argmax((tpr + tnr) / 2))]))
    if not values:
        raise ValueError("Validation split did not contain both classes.")
    low, high = np.quantile(values, [0.05, 0.95]).tolist()
    return {"low_threshold": float(low), "high_threshold": float(high),
            "method": "5th/95th percentile of bootstrapped validation thresholds maximizing balanced accuracy",
            "bootstrap_replicates": len(values), "seed": seed}


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--splits", default="data/splits")
    parser.add_argument("--batch-size", type=int, default=32)
    parser.add_argument("--seed", type=int, default=42)
    args = parser.parse_args()
    validation = pd.read_csv(Path(args.splits) / "validation.csv")
    test = pd.read_csv(Path(args.splits) / "test.csv")
    torch.set_num_threads(min(4, torch.get_num_threads()))
    tokenizer, model = _load_model()
    val_logits, validation_inference_seconds = logits_for(validation.review_text.astype(str).tolist(), tokenizer, model, args.batch_size)
    temperature = calibrate_temperature(val_logits, validation.label_id.to_numpy())
    val_logits_scaled = val_logits / temperature
    val_probabilities = torch.softmax(torch.tensor(val_logits_scaled), dim=1).numpy()[:, 0]
    thresholds = thresholds_from_validation(val_probabilities, validation.label_id.to_numpy(), args.seed)
    test_logits, test_inference_seconds = logits_for(test.review_text.astype(str).tolist(), tokenizer, model, args.batch_size)
    test_probabilities = torch.softmax(torch.tensor(test_logits / temperature), dim=1).numpy()[:, 0]
    predictions = np.where(test_probabilities >= 0.5, 0, 1)
    binary_targets = (test.label_id.to_numpy() == 0).astype(int)
    ece = 0.0
    for low, high in zip(np.linspace(0, 1, 11)[:-1], np.linspace(0, 1, 11)[1:]):
        mask = (test_probabilities >= low) & ((test_probabilities < high) if high < 1 else (test_probabilities <= high))
        if mask.any():
            ece += float(mask.mean() * abs(test_probabilities[mask].mean() - binary_targets[mask].mean()))
    report = {
        "model": "Existing restored DistilBERT; no training performed",
        "label_mapping": {"CG": 0, "OR": 1}, "temperature": temperature,
        "calibration_fit": "Validation only; scalar temperature minimizes validation negative log-likelihood",
        "inference_seconds": {"validation": validation_inference_seconds, "test": test_inference_seconds},
        "thresholds": thresholds, "validation_rows": len(validation), "test_rows": len(test),
        "test_metrics": {
            "accuracy": float(accuracy_score(test.label_id, predictions)),
            "balanced_accuracy": float(balanced_accuracy_score(test.label_id, predictions)),
            "precision_macro": float(precision_score(test.label_id, predictions, average="macro", zero_division=0)),
            "recall_macro": float(recall_score(test.label_id, predictions, average="macro", zero_division=0)),
            "f1_macro": float(f1_score(test.label_id, predictions, average="macro", zero_division=0)),
            "brier_score_cg": float(brier_score_loss(binary_targets, test_probabilities)),
            "expected_calibration_error_cg_10_bins": ece,
            "confusion_matrix_labels_cg_or": confusion_matrix(test.label_id, predictions, labels=[0, 1]).tolist(),
            "classification_report": classification_report(test.label_id, predictions, labels=[0, 1], target_names=["CG", "OR"], output_dict=True, zero_division=0),
        },
    }
    (MODEL_PATH / "decision_thresholds.json").write_text(json.dumps({"temperature": temperature, **thresholds}, indent=2), encoding="utf-8")
    output = Path("models/results")
    output.mkdir(parents=True, exist_ok=True)
    (output / "distilbert_evaluation.json").write_text(json.dumps(report, indent=2), encoding="utf-8")
    print(json.dumps(report, indent=2))


if __name__ == "__main__":
    main()
