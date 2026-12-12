from pathlib import Path
import json
import os
from threading import Lock


PROJECT_ROOT = Path(__file__).resolve().parents[1]
MODEL_PATH = PROJECT_ROOT / "models" / "fake_review_bert"
_tokenizer = None
_model = None
_model_lock = Lock()


def _load_model():
    """Load the local classifier on first use, with a clear missing-weights error."""
    global _tokenizer, _model

    if _model is not None:
        return _tokenizer, _model

    with _model_lock:
        if _model is not None:
            return _tokenizer, _model

        weights_path = MODEL_PATH / "model.safetensors"
        try:
            with weights_path.open("rb") as model_file:
                header = model_file.read(128)
            if b"git-lfs.github.com/spec/v1" in header:
                raise RuntimeError(
                    "DistilBERT weights are Git LFS pointers. Fetch the LFS objects "
                    "or train the model before requesting predictions."
                )

            import torch
            from transformers import DistilBertForSequenceClassification, DistilBertTokenizer

            tokenizer = DistilBertTokenizer.from_pretrained(
                str(MODEL_PATH), local_files_only=True
            )
            model = DistilBertForSequenceClassification.from_pretrained(
                str(MODEL_PATH), local_files_only=True
            )
            model.eval()
        except Exception as exc:
            raise RuntimeError(f"Could not load ReviewRisk model at {MODEL_PATH}: {exc}") from exc

        _tokenizer, _model = tokenizer, model
        return _tokenizer, _model


def _predict_distilbert(review_text):
    tokenizer, model = _load_model()
    import torch

    inputs = tokenizer(
        review_text,
        return_tensors="pt",
        truncation=True,
        padding=True,
        max_length=128
    )

    with torch.no_grad():
        outputs = model(**inputs)

    logits = outputs.logits
    calibration_path = MODEL_PATH / "decision_thresholds.json"
    temperature = 1.0
    if calibration_path.is_file():
        try:
            temperature = float(json.loads(calibration_path.read_text(encoding="utf-8")).get("temperature", 1.0))
            if temperature <= 0:
                temperature = 1.0
        except (ValueError, OSError, TypeError):
            temperature = 1.0
    probabilities = torch.softmax(logits / temperature, dim=1)

    # ml/train_bert_model.py maps CG -> 0 and OR -> 1. These are corpus labels,
    # not proof that a review is fraudulent or truthful in the real world.
    computer_generated_score = probabilities[0][0].item()
    original_review_score = probabilities[0][1].item()
    dataset_label = "CG" if computer_generated_score >= original_review_score else "OR"

    # Keep the existing UI/API vocabulary as compatibility aliases while also
    # returning the actual dataset label and its explicit probabilities.
    prediction = "Fake Review" if dataset_label == "CG" else "Genuine Review"

    return {
        "review": review_text,
        "prediction": prediction,
        "dataset_label": dataset_label,
        "dataset_label_meaning": (
            "Computer Generated" if dataset_label == "CG" else "Original Review"
        ),
        "computer_generated_probability": round(computer_generated_score, 6),
        "original_review_probability": round(original_review_score, 6),
        # Legacy keys map to CG/OR respectively for the existing frontend.
        "fake_probability": round(computer_generated_score, 6),
        "genuine_probability": round(original_review_score, 6),
    }


def predict_review(review_text):
    """Use the validation-selected baseline when configured, else local DistilBERT."""
    selected = os.getenv("REVIEWRISK_CLASSIFIER", "tfidf_linear_svm_calibrated").strip().lower()
    if selected == "distilbert":
        result = _predict_distilbert(review_text)
        result["classifier"] = "distilbert"
        from ml.model_info import model_version
        result["model_version"] = model_version("distilbert")
        return result
    from ml.baseline_predict import predict_baseline
    return predict_baseline(review_text, selected)


# Test the model locally
if __name__ == "__main__":

    sample_review = "This is the best product ever!!! Buy now!!! 100% recommended!!! Amazing amazing amazing!!!"

    result = predict_review(sample_review)

    print("\nPrediction Result:")
    print(result)
