"""Train and compare leakage-safe text baselines on prepared split CSVs."""
import argparse
import json
import time
from pathlib import Path

import joblib
import numpy as np
import pandas as pd
from sklearn.ensemble import RandomForestClassifier
from sklearn.feature_extraction.text import HashingVectorizer
from sklearn.linear_model import LogisticRegression
from sklearn.metrics import (accuracy_score, balanced_accuracy_score, brier_score_loss,
                             classification_report, confusion_matrix, f1_score,
                             precision_score, recall_score)
from sklearn.calibration import CalibratedClassifierCV
from sklearn.pipeline import make_pipeline
from sklearn.preprocessing import StandardScaler
from sklearn.svm import LinearSVC

from ml.features import linguistic_features, make_tfidf
from ml.preprocess import normalize_review
from ml.thresholds import conformal_abstention_band

LABELS = ["CG", "OR"]


def _positive_probability(model, matrix):
    index = list(model.classes_).index(0)
    return model.predict_proba(matrix)[:, index]


def _metrics(model, matrix, y_true):
    inference_start = time.perf_counter()
    probabilities = _positive_probability(model, matrix)
    inference_seconds = time.perf_counter() - inference_start
    predictions = np.where(probabilities >= 0.5, 0, 1)
    binary_targets = (np.asarray(y_true) == 0).astype(int)
    ece = 0.0
    for low, high in zip(np.linspace(0, 1, 11)[:-1], np.linspace(0, 1, 11)[1:]):
        mask = (probabilities >= low) & ((probabilities < high) if high < 1 else (probabilities <= high))
        if mask.any():
            ece += float(mask.mean() * abs(probabilities[mask].mean() - binary_targets[mask].mean()))
    return {
        "accuracy": float(accuracy_score(y_true, predictions)),
        "balanced_accuracy": float(balanced_accuracy_score(y_true, predictions)),
        "precision_macro": float(precision_score(y_true, predictions, average="macro", zero_division=0)),
        "recall_macro": float(recall_score(y_true, predictions, average="macro", zero_division=0)),
        "f1_macro": float(f1_score(y_true, predictions, average="macro", zero_division=0)),
        "brier_score_cg": float(brier_score_loss(binary_targets, probabilities)),
        "expected_calibration_error_cg_10_bins": ece,
        "confusion_matrix_labels_cg_or": confusion_matrix(y_true, predictions, labels=[0, 1]).tolist(),
        "classification_report": classification_report(y_true, predictions, labels=[0, 1],
                                                        target_names=LABELS, output_dict=True, zero_division=0),
        "test_inference_seconds": inference_seconds,
    }


def _threshold_band(model, validation_matrix, y_validation):
    """Derive a binary abstention band from held-out validation probabilities."""
    probabilities = _positive_probability(model, validation_matrix)
    return conformal_abstention_band(probabilities, y_validation, alpha=0.10)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--splits", default="data/splits")
    parser.add_argument("--output", default="models/baselines")
    parser.add_argument("--seed", type=int, default=42)
    args = parser.parse_args()
    split_dir, output = Path(args.splits), Path(args.output)
    output.mkdir(parents=True, exist_ok=True)
    frames = {name: pd.read_csv(split_dir / f"{name}.csv") for name in ("train", "validation", "test")}
    if any("label_id" not in frame or "review_text" not in frame for frame in frames.values()):
        raise ValueError("Each split must contain review_text and label_id columns; run ml.data_pipeline first.")
    X = {name: [normalize_review(v) for v in frame.review_text.astype(str)] for name, frame in frames.items()}
    y = {name: frame.label_id.astype(int).to_numpy() for name, frame in frames.items()}
    vectorizer = make_tfidf()
    matrices = {"train": vectorizer.fit_transform(X["train"])}
    matrices.update({name: vectorizer.transform(X[name]) for name in ("validation", "test")})
    joblib.dump(vectorizer, output / "tfidf_vectorizer.joblib")

    # A fixed-dimensional hashing representation avoids an expensive second
    # vocabulary fit while keeping the forest's feature space bounded.
    hasher = HashingVectorizer(n_features=128, ngram_range=(1, 2), alternate_sign=False,
                               norm="l2", dtype=np.float32)
    hashed = {name: hasher.transform(X[name]).toarray() for name in X}
    train_features = np.hstack([hashed["train"], linguistic_features(X["train"])])
    extra = {name: np.hstack([hashed[name], linguistic_features(X[name])]) for name in ("validation", "test")}
    forest_pipeline = make_pipeline(StandardScaler(), RandomForestClassifier(
        n_estimators=300, class_weight="balanced", random_state=args.seed, n_jobs=-1,
        min_samples_leaf=2,
    ))

    models = {
        "tfidf_logistic_regression": (LogisticRegression(max_iter=2000, class_weight="balanced", random_state=args.seed), matrices),
        "tfidf_linear_svm_calibrated": (CalibratedClassifierCV(estimator=LinearSVC(class_weight="balanced", random_state=args.seed), method="sigmoid", cv=3), matrices),
        "random_forest_hashed_linguistic": (forest_pipeline, {"train": train_features, "validation": extra["validation"], "test": extra["test"]}),
    }
    report = {"label_mapping": {"CG": 0, "OR": 1}, "train_rows": len(y["train"]),
              "validation_rows": len(y["validation"]), "test_rows": len(y["test"]),
              "random_seed": args.seed, "models": {}}
    for name, (model, data) in models.items():
        started = time.perf_counter()
        model.fit(data["train"], y["train"])
        fit_seconds = time.perf_counter() - started
        result = _metrics(model, data["test"], y["test"])
        result["fit_seconds"] = fit_seconds
        result["thresholds"] = _threshold_band(model, data["validation"], y["validation"])
        result["features"] = "train-fitted word/bigram TF-IDF" if name.startswith("tfidf") else "128 hashed word/bigram features + 9 linguistic features"
        joblib.dump(model, output / f"{name}.joblib")
        report["models"][name] = result
        print(f"{name}: test macro-F1={result['f1_macro']:.4f}, fit={fit_seconds:.1f}s")
    (output / "comparison_report.json").write_text(json.dumps(report, indent=2), encoding="utf-8")
    print(f"Saved actual evaluation report: {output / 'comparison_report.json'}")


if __name__ == "__main__":
    main()
