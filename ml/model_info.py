"""Deterministic fingerprints for the artifacts and decision settings in use."""
from functools import lru_cache
import hashlib
import json
from pathlib import Path


PROJECT_ROOT = Path(__file__).resolve().parents[1]


@lru_cache(maxsize=4)
def model_version(classifier: str) -> str:
    classifier = classifier.strip().lower()
    baseline_dir = PROJECT_ROOT / "models" / "baselines"
    if classifier == "distilbert":
        model_dir = PROJECT_ROOT / "models" / "fake_review_bert"
        files = [model_dir / name for name in (
            "model.safetensors", "config.json", "tokenizer.json",
            "tokenizer_config.json", "vocab.txt", "decision_thresholds.json",
        )]
        settings = {"architecture": "DistilBertForSequenceClassification", "classes": {"CG": 0, "OR": 1}}
    elif classifier == "random_forest_hashed_linguistic":
        files = [baseline_dir / f"{classifier}.joblib"]
        settings = {"features": "128 hashed word/bigram plus 9 linguistic", "classes": {"CG": 0, "OR": 1}}
    elif classifier in {"tfidf_logistic_regression", "tfidf_linear_svm_calibrated"}:
        files = [baseline_dir / f"{classifier}.joblib", baseline_dir / "tfidf_vectorizer.joblib"]
        settings = {"classes": {"CG": 0, "OR": 1}}
    else:
        raise ValueError(f"Unknown ReviewRisk classifier: {classifier}")

    digest = hashlib.sha256()
    found = 0
    for path in files:
        if path.is_file():
            found += 1
            digest.update(path.name.encode("utf-8"))
            with path.open("rb") as stream:
                for block in iter(lambda: stream.read(1024 * 1024), b""):
                    digest.update(block)
    if classifier != "distilbert":
        report_path = baseline_dir / "comparison_report.json"
        try:
            model_record = json.loads(report_path.read_text(encoding="utf-8"))["models"][classifier]
            settings["validation_thresholds"] = model_record["thresholds"]
            settings["random_seed"] = model_record.get("random_seed", 42)
        except (OSError, ValueError, KeyError, TypeError):
            settings["validation_thresholds"] = "not-available"
    digest.update(json.dumps(settings, sort_keys=True, separators=(",", ":")).encode("utf-8"))
    if not found:
        raise FileNotFoundError(f"No model artifacts found for classifier {classifier}.")
    return f"sha256:{digest.hexdigest()[:16]}"
