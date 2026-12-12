"""Select and calibrate on group-disjoint folds of validation only.

No test rows are read and no model is retrained. A fixed stratified-group fold
selects the classifier; remaining validation groups calibrate baseline
abstention thresholds.
"""
import json
from pathlib import Path

import joblib
import numpy as np
import pandas as pd
import torch
from sklearn.feature_extraction.text import HashingVectorizer
from sklearn.metrics import balanced_accuracy_score, f1_score
from sklearn.model_selection import StratifiedGroupKFold

from ml.evaluate_bert import logits_for
from ml.features import linguistic_features
from ml.predict import MODEL_PATH, _load_model
from ml.preprocess import normalize_review
from ml.thresholds import conformal_abstention_band


def _score(probabilities, labels):
    predicted = np.where(probabilities >= 0.5, 0, 1)
    return {"macro_f1": float(f1_score(labels, predicted, average="macro", zero_division=0)),
            "balanced_accuracy": float(balanced_accuracy_score(labels, predicted))}


def _cg_probability(model, matrix):
    return model.predict_proba(matrix)[:, list(model.classes_).index(0)]


def main():
    validation = pd.read_csv("data/splits/validation.csv")
    # Keep near-duplicate groups wholly on one side of model selection and
    # threshold calibration. A fixed fold provides a reproducible selection set.
    splitter = StratifiedGroupKFold(n_splits=10, shuffle=True, random_state=42)
    calibration_indices, selection_indices = next(splitter.split(
        validation, validation.label_id.astype(int), groups=validation.duplicate_group_id
    ))
    sample = validation.iloc[selection_indices]
    texts = [normalize_review(value) for value in sample.review_text.astype(str)]
    labels = sample.label_id.astype(int).to_numpy()
    models_dir = Path("models/baselines")
    vectorizer = joblib.load(models_dir / "tfidf_vectorizer.joblib")
    tfidf = vectorizer.transform(texts)
    scores = {}
    for name in ("tfidf_logistic_regression", "tfidf_linear_svm_calibrated"):
        model = joblib.load(models_dir / f"{name}.joblib")
        p_cg = _cg_probability(model, tfidf)
        scores[name] = _score(p_cg, labels)

    forest_name = "random_forest_hashed_linguistic"
    forest = joblib.load(models_dir / f"{forest_name}.joblib")
    hasher = HashingVectorizer(n_features=128, ngram_range=(1, 2), alternate_sign=False,
                               norm="l2", dtype=np.float32)
    rf_features = np.hstack([hasher.transform(texts).toarray(), linguistic_features(texts)])
    p_cg = _cg_probability(forest, rf_features)
    scores[forest_name] = _score(p_cg, labels)

    tokenizer, bert = _load_model()
    logits, inference_seconds = logits_for(texts, tokenizer, bert, batch_size=128)
    calibration = json.loads((MODEL_PATH / "decision_thresholds.json").read_text(encoding="utf-8"))
    p_cg = torch.softmax(torch.tensor(logits / float(calibration["temperature"])), dim=1).numpy()[:, 0]
    scores["distilbert"] = _score(p_cg, labels)
    selected = max(scores, key=lambda name: (scores[name]["macro_f1"], scores[name]["balanced_accuracy"]))

    # The fixed group-held-out model-selection fold is kept separate from the
    # rows used to calibrate abstention thresholds. No test rows are read here.
    calibration = validation.iloc[calibration_indices]
    calibration_texts = [normalize_review(value) for value in calibration.review_text.astype(str)]
    calibration_labels = calibration.label_id.astype(int).to_numpy()
    calibration_tfidf = vectorizer.transform(calibration_texts)
    baseline_report_path = Path("models/baselines/comparison_report.json")
    baseline_report = json.loads(baseline_report_path.read_text(encoding="utf-8"))
    for name in ("tfidf_logistic_regression", "tfidf_linear_svm_calibrated"):
        model = joblib.load(models_dir / f"{name}.joblib")
        baseline_report["models"][name]["thresholds"] = conformal_abstention_band(
            _cg_probability(model, calibration_tfidf), calibration_labels, alpha=0.10
        )

    forest = joblib.load(models_dir / "random_forest_hashed_linguistic.joblib")
    calibration_rf_features = np.hstack([
        hasher.transform(calibration_texts).toarray(), linguistic_features(calibration_texts)
    ])
    baseline_report["models"][forest_name]["thresholds"] = conformal_abstention_band(
        _cg_probability(forest, calibration_rf_features), calibration_labels, alpha=0.10
    )
    baseline_report["threshold_calibration"] = {
        "split": "group-disjoint validation rows excluding the fixed model-selection fold",
        "selection_rows": int(len(sample)),
        "calibration_rows": int(len(calibration)),
        "nominal_miscoverage": 0.10,
        "seed": 42,
        "note": "Threshold recalibration changes no model artifacts or held-out test metrics.",
    }
    baseline_report_path.write_text(json.dumps(baseline_report, indent=2), encoding="utf-8")

    report = {
        "selection_method": "Highest macro-F1 at binary p(CG)>=0.5 on a fixed, stratified-group validation fold; test split not accessed",
        "split": "validation", "sample_rows": len(sample),
        "sample_label_counts": {"CG": int((labels == 0).sum()), "OR": int((labels == 1).sum())},
        "random_seed": 42, "distilbert_inference_seconds": inference_seconds,
        "scores": scores, "selected_classifier": selected,
        "threshold_calibration": baseline_report["threshold_calibration"],
        "selected_thresholds": baseline_report["models"].get(selected, {}).get("thresholds"),
    }
    output = Path("models/results/validation_model_selection.json")
    output.parent.mkdir(parents=True, exist_ok=True)
    output.write_text(json.dumps(report, indent=2), encoding="utf-8")
    print(json.dumps(report, indent=2))


if __name__ == "__main__":
    main()
