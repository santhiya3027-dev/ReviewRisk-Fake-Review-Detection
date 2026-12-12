import pandas as pd

from ml.authenticity import classify_authenticity
from ml.data_pipeline import LABEL_MAP, prepare_splits, validate_dataset
from ml.features import linguistic_features, make_tfidf
from ml.preprocess import normalize_review
from ml.sentiment import analyze_sentiment


def test_original_label_mapping():
    assert LABEL_MAP == {"CG": 0, "OR": 1}


def test_preprocessing_and_tfidf():
    assert normalize_review("  Good\n\tproduct! ") == "Good product!"
    vectorizer = make_tfidf()
    matrix = vectorizer.fit_transform(["good product", "bad product", "good item"])
    assert matrix.shape[0] == 3
    assert linguistic_features(["GOOD!!! good product"])[0].shape == (9,)


def test_validation_and_duplicate_leakage_prevention():
    near_a = "I bought this camera for family photos and the picture quality stays clear in dim indoor light and outside in daylight."
    near_b = "I bought this camera for family photos and the picture quality stays clear, in dim indoor light and outside in daylight."
    frame = pd.DataFrame({"review_text": [f"unique {i}" for i in range(18)] + [" UNIQUE   0 ", near_a, near_b],
                          "label": ["CG", "OR"] * 9 + ["CG", "OR", "OR"]})
    report = validate_dataset(frame)
    assert report["duplicate_normalized_review_texts_after_first"] == 1
    train, validation, test = prepare_splits(frame, seed=7)
    normalized = [set(part.review_text.str.lower().str.replace(r"\s+", " ", regex=True))
                  for part in (train, validation, test)]
    assert not (normalized[0] & normalized[1] or normalized[0] & normalized[2] or normalized[1] & normalized[2])
    groups = [set(part.duplicate_group_id) for part in (train, validation, test)]
    assert not (groups[0] & groups[1] or groups[0] & groups[2] or groups[1] & groups[2])
    near_pair_parts = [part for part in (train, validation, test)
                       if part.review_text.str.contains("camera for family photos", regex=False).any()]
    assert len(near_pair_parts) == 1
    assert near_pair_parts[0].review_text.str.contains("camera for family photos", regex=False).sum() == 2
    assert {int(row) for part in (train, validation, test) for row in part.label_id} == {0, 1}


def test_uncertainty_classifier():
    assert classify_authenticity(0.1, 0.2, 0.8)["authenticity"] == "Likely Genuine"
    assert classify_authenticity(0.5, 0.2, 0.8)["authenticity"] == "Suspicious"
    assert classify_authenticity(0.9, 0.2, 0.8)["authenticity"] == "Likely Fake"
    assert classify_authenticity(0.55, 0.58, 0.60)["dataset_label"] == "OR"


def test_serving_svm_explanation_aggregates_fold_margins_without_using_probabilities():
    from ml.baseline_predict import explain_linear_svm, _load
    classifier, vectorizer = _load("tfidf_linear_svm_calibrated")
    matrix = vectorizer.transform(["This product works perfectly and feels sturdy."])
    explanation = explain_linear_svm(matrix, classifier, vectorizer)
    assert explanation["available"] is True
    assert explanation["method"] == "mean per-feature raw margins across fitted calibration folds"
    assert explanation["toward_or"] and explanation["toward_cg"]
    assert all(item["raw_margin_contribution"] > 0 for item in explanation["toward_or"])
    assert all(item["raw_margin_contribution"] < 0 for item in explanation["toward_cg"])
    assert "not calibrated probabilities" in explanation["note"]


def test_conformal_abstention_thresholds_and_boundary_outputs():
    from ml.thresholds import conformal_abstention_band

    band = conformal_abstention_band(
        [0.02, 0.98, 0.03, 0.97, 0.50, 0.52, 0.48, 0.45],
        [0, 1, 0, 1, 0, 1, 0, 1],
        alpha=0.25,
    )
    assert 0 <= band["low_threshold"] <= band["high_threshold"] <= 1
    assert band["calibration_rows"] == 8
    assert band["method"].startswith("Split-conformal")
    assert band["empirical_calibration_coverage"] >= 0.75
    assert classify_authenticity(0.0, band["low_threshold"], band["high_threshold"])["authenticity"] == "Likely Genuine"
    assert classify_authenticity(0.5, band["low_threshold"], band["high_threshold"])["authenticity"] == "Suspicious"
    assert classify_authenticity(1.0, band["low_threshold"], band["high_threshold"])["authenticity"] == "Likely Fake"


def test_independent_sentiment_classes():
    assert analyze_sentiment("Excellent, wonderful product! I love it.")["sentiment"] == "Positive"
    assert analyze_sentiment("Terrible, awful product. I hate it.")["sentiment"] == "Negative"
    assert analyze_sentiment("The package arrived on Tuesday.")["sentiment"] == "Neutral"


def test_restored_distilbert_load_and_predict(monkeypatch):
    from ml.predict import predict_review
    monkeypatch.setenv("REVIEWRISK_CLASSIFIER", "distilbert")
    result = predict_review("The product arrived as described and works well.")
    assert result["dataset_label"] in {"CG", "OR"}
    assert result["dataset_label_meaning"] in {"Computer Generated", "Original Review"}
    assert result["model_version"].startswith("sha256:")
    assert abs(result["computer_generated_probability"] + result["original_review_probability"] - 1) < 0.01


def test_distilbert_text_embeddings():
    from ml.embeddings import embed_texts
    vectors = embed_texts(["The product fits and works as described."])
    assert vectors.shape == (1, 768)
    assert bool((vectors == vectors).all())


def test_baseline_classifiers_load_with_correct_corpus_probability_mapping():
    from ml.baseline_predict import ALLOWED_MODELS, predict_baseline
    for model_name in sorted(ALLOWED_MODELS):
        result = predict_baseline("The product works as described and arrived promptly.", model_name)
        assert result["classifier"] == model_name
        assert result["model_version"].startswith("sha256:")
        assert result["dataset_label"] in {"CG", "OR"}
        assert 0 <= result["computer_generated_probability"] <= 1
        assert 0 <= result["original_review_probability"] <= 1
        assert abs(result["computer_generated_probability"] + result["original_review_probability"] - 1) < 0.01


def test_admin_password_hash_verification():
    from backend.security import hash_password, verify_password
    encoded = hash_password("local-test-password", salt=b"1234567890abcdef", iterations=100_000)
    assert verify_password("local-test-password", encoded)
    assert not verify_password("wrong-password", encoded)
    assert not verify_password("local-test-password", "not-a-valid-hash")


def test_selected_svm_validation_thresholds_load(monkeypatch):
    import json
    from pathlib import Path
    from backend.main import _thresholds
    report = json.loads(Path("models/baselines/comparison_report.json").read_text(encoding="utf-8"))
    expected = report["models"]["tfidf_linear_svm_calibrated"]["thresholds"]
    monkeypatch.setenv("REVIEWRISK_CLASSIFIER", "tfidf_linear_svm_calibrated")
    assert _thresholds() == (expected["low_threshold"], expected["high_threshold"])
