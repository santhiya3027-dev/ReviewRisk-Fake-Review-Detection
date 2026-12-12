"""Validation-only uncertainty thresholds for binary corpus classifiers."""

import math

import numpy as np


def conformal_abstention_band(computer_generated_probabilities, labels, alpha=0.10):
    """Return a split-conformal uncertainty band from held-out calibration rows.

    A label is included in a prediction set when its probability is at least
    ``1 - q``, where ``q`` is the finite-sample conformal quantile of
    ``1 - P(true label)``. For a binary classifier, an empty or two-label set
    is represented as ``Suspicious`` by the interval between the returned
    thresholds. This is a decision aid; it is not a third corpus label.
    """
    probabilities = np.asarray(computer_generated_probabilities, dtype=float)
    targets = np.asarray(labels, dtype=int)
    if probabilities.ndim != 1 or targets.ndim != 1 or len(probabilities) != len(targets):
        raise ValueError("Expected equal-length one-dimensional probabilities and labels.")
    if not len(targets):
        raise ValueError("At least one calibration row is required.")
    if not np.isfinite(probabilities).all() or np.any((probabilities < 0) | (probabilities > 1)):
        raise ValueError("Probabilities must be finite values between zero and one.")
    if not np.isin(targets, [0, 1]).all():
        raise ValueError("Labels must use the corpus class IDs 0 (CG) and 1 (OR).")
    if not 0 < alpha < 1:
        raise ValueError("alpha must be strictly between zero and one.")

    true_class_probabilities = np.where(targets == 0, probabilities, 1 - probabilities)
    nonconformity = 1 - true_class_probabilities
    rank = min(len(targets), math.ceil((len(targets) + 1) * (1 - alpha)))
    quantile = float(np.partition(nonconformity, rank - 1)[rank - 1])
    low, high = sorted((quantile, 1 - quantile))
    class_included = np.column_stack((probabilities >= 1 - quantile,
                                      (1 - probabilities) >= 1 - quantile))
    covered = class_included[np.arange(len(targets)), targets]

    return {
        "low_threshold": float(low),
        "high_threshold": float(high),
        "method": "Split-conformal prediction-set uncertainty; Suspicious represents an empty or multi-class prediction set",
        "nominal_miscoverage": float(alpha),
        "nonconformity_quantile": quantile,
        "calibration_rows": int(len(targets)),
        "empirical_calibration_coverage": float(covered.mean()),
    }
