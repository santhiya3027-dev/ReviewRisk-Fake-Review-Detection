"""Probability interpretation: preserve CG/OR labels and surface uncertainty."""


def classify_authenticity(computer_generated_probability, low_threshold, high_threshold):
    if not 0 <= low_threshold <= high_threshold <= 1:
        raise ValueError("Thresholds must satisfy 0 <= low <= high <= 1.")
    p_cg = float(computer_generated_probability)
    if not 0 <= p_cg <= 1:
        raise ValueError("Probability must be between zero and one.")
    if p_cg < low_threshold:
        label = "Likely Genuine"
    elif p_cg > high_threshold:
        label = "Likely Fake"
    else:
        label = "Suspicious"
    decision_threshold = (low_threshold + high_threshold) / 2
    dataset_label = "CG" if p_cg >= decision_threshold else "OR"
    return {"authenticity": label, "risk_score": round(100 * p_cg, 1),
            "confidence_percentage": round(100 * max(p_cg, 1 - p_cg), 1),
            "dataset_label": dataset_label,
            "dataset_label_meaning": "Computer Generated" if dataset_label == "CG" else "Original Review"}
