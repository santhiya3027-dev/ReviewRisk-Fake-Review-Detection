"""Load and run a previously evaluated TF-IDF/Random Forest baseline."""
from functools import lru_cache
from pathlib import Path

import joblib
import numpy as np
from sklearn.feature_extraction.text import HashingVectorizer

from ml.features import linguistic_features
from ml.model_info import model_version
from ml.preprocess import normalize_review

PROJECT_ROOT = Path(__file__).resolve().parents[1]
BASELINE_DIR = PROJECT_ROOT / "models" / "baselines"
ALLOWED_MODELS = {
    "tfidf_logistic_regression",
    "tfidf_linear_svm_calibrated",
    "random_forest_hashed_linguistic",
}


@lru_cache(maxsize=4)
def _load(model_name):
    if model_name not in ALLOWED_MODELS:
        raise RuntimeError("Requested baseline model is not available.")
    classifier = joblib.load(BASELINE_DIR / f"{model_name}.joblib")
    if model_name == "random_forest_hashed_linguistic":
        return classifier, None
    vectorizer = joblib.load(BASELINE_DIR / "tfidf_vectorizer.joblib")
    return classifier, vectorizer


def predict_baseline(review_text, model_name):
    classifier, vectorizer = _load(model_name)
    review = normalize_review(review_text)
    if model_name == "random_forest_hashed_linguistic":
        hasher = HashingVectorizer(n_features=128, ngram_range=(1, 2), alternate_sign=False,
                                   norm="l2", dtype=np.float32)
        matrix = np.hstack([hasher.transform([review]).toarray(), linguistic_features([review])])
    else:
        matrix = vectorizer.transform([review])
    class_order = list(classifier.classes_)
    probabilities = classifier.predict_proba(matrix)[0]
    cg_probability = float(probabilities[class_order.index(0)])
    or_probability = float(probabilities[class_order.index(1)])
    label = "CG" if cg_probability >= 0.5 else "OR"
    meaning = "Computer Generated" if label == "CG" else "Original Review"
    prediction = "Fake Review" if label == "CG" else "Genuine Review"
    result = {
        "review": review_text, "prediction": prediction,
        "dataset_label": label, "dataset_label_meaning": meaning,
        "computer_generated_probability": round(cg_probability, 6),
        "original_review_probability": round(or_probability, 6),
        "fake_probability": round(cg_probability, 6),
        "genuine_probability": round(or_probability, 6),
        "classifier": model_name,
        "model_version": model_version(model_name),
    }
    if model_name == "tfidf_linear_svm_calibrated":
        result["model_explanation"] = explain_linear_svm(matrix, classifier, vectorizer)
    return result


def explain_linear_svm(matrix, calibrated_classifier, vectorizer, *, limit=8):
    """Aggregate raw binary LinearSVC feature margins across calibration folds.

    Contributions are TF-IDF value * LinearSVC coefficient. Positive values
    point toward classes_[1] (OR); negative values point toward classes_[0] (CG).
    Fold contributions are averaged. They explain the uncalibrated margin, not
    the CalibratedClassifierCV probabilities.
    """
    estimators = getattr(calibrated_classifier, "calibrated_classifiers_", None)
    if not estimators:
        return {"available": False, "reason": "The fitted calibrated estimator exposes no fold estimators."}
    class_order = list(calibrated_classifier.classes_)
    if class_order != [0, 1]:
        return {"available": False, "reason": "Expected binary class order [CG=0, OR=1]."}
    try:
        names = vectorizer.get_feature_names_out()
        contributions = []
        for calibrated in estimators:
            estimator = getattr(calibrated, "estimator", None)
            coef = getattr(estimator, "coef_", None)
            if coef is None or coef.shape[0] != 1 or coef.shape[1] != len(names):
                return {"available": False, "reason": "Underlying estimator is not a compatible binary linear model."}
            contributions.append(matrix.multiply(coef).toarray()[0])
        mean_contribution = np.mean(np.vstack(contributions), axis=0)
        active = np.flatnonzero(matrix.toarray()[0])
        ranked = sorted(active, key=lambda index: abs(mean_contribution[index]), reverse=True)[:limit]
        toward_cg, toward_or = [], []
        for index in ranked:
            value = float(mean_contribution[index])
            item = {"term": str(names[index]), "raw_margin_contribution": round(value, 6)}
            (toward_or if value >= 0 else toward_cg).append(item)
        return {"available": True, "method": "mean per-feature raw margins across fitted calibration folds",
                "toward_cg": toward_cg, "toward_or": toward_or,
                "note": "Directional raw SVM margin contributions; these are not calibrated probabilities or causal explanations."}
    except (AttributeError, IndexError, TypeError, ValueError):
        return {"available": False, "reason": "Model/vectorizer structure did not support a reliable linear explanation."}
