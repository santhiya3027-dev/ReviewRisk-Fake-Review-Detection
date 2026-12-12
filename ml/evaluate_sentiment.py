"""Evaluate VADER sentiment against rating-derived weak labels on held-out test rows."""
import json
from pathlib import Path

import pandas as pd
from sklearn.metrics import accuracy_score, classification_report, confusion_matrix, f1_score

from ml.sentiment import analyze_sentiment


def main():
    test = pd.read_csv("data/splits/test.csv")
    test["rating"] = pd.to_numeric(test["rating"], errors="coerce")
    valid = test["rating"].between(1, 5) & test["review_text"].notna()
    evaluated = test.loc[valid].copy()
    labels = evaluated["rating"].map(lambda r: "Negative" if r <= 2 else "Neutral" if r == 3 else "Positive")
    predictions = evaluated["review_text"].map(lambda text: analyze_sentiment(str(text))["sentiment"])
    classes = ["Negative", "Neutral", "Positive"]
    report = {
        "method": "VADER text-only sentiment versus rating-derived weak labels (1-2 Negative, 3 Neutral, 4-5 Positive)",
        "split": "held-out test; ratings are labels only and are not model inputs",
        "rows_total": int(len(test)), "rows_evaluated": int(len(evaluated)),
        "rows_excluded_invalid_rating_or_text": int(len(test) - len(evaluated)),
        "accuracy": float(accuracy_score(labels, predictions)),
        "macro_f1": float(f1_score(labels, predictions, labels=classes, average="macro", zero_division=0)),
        "classification_report": classification_report(labels, predictions, labels=classes, output_dict=True, zero_division=0),
        "confusion_matrix_labels_negative_neutral_positive": confusion_matrix(labels, predictions, labels=classes).tolist(),
        "label_counts": {label: int((labels == label).sum()) for label in classes},
        "prediction_counts": {label: int((predictions == label).sum()) for label in classes},
        "caveat": "Rating-derived labels are weak proxies for expressed text sentiment, especially for neutral ratings, and performance is corpus-specific.",
    }
    output = Path("models/results/sentiment_evaluation.json")
    output.parent.mkdir(parents=True, exist_ok=True)
    output.write_text(json.dumps(report, indent=2), encoding="utf-8")
    print(json.dumps(report, indent=2))


if __name__ == "__main__":
    main()
