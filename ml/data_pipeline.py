"""Validate the Salminen review corpus and make reproducible stratified splits.

Run from the repository root with:
    python -m ml.data_pipeline path/to/fake_reviews_dataset.csv

This module never downloads or fabricates review records.
"""

import argparse
import hashlib
import json
from pathlib import Path

import pandas as pd
import numpy as np
from sklearn.model_selection import StratifiedGroupKFold

from ml.near_duplicates import near_duplicate_groups


LABEL_MAP = {"CG": 0, "OR": 1}
TEXT_COLUMNS = ("text_", "text")
PROJECT_ROOT = Path(__file__).resolve().parents[1]


def load_dataset(csv_path):
    """Read the supplied CSV and normalize its text column to ``review_text``."""
    csv_path = Path(csv_path)
    if not csv_path.is_file():
        raise FileNotFoundError(f"Dataset CSV not found: {csv_path}")

    frame = pd.read_csv(csv_path)
    if "label" not in frame.columns:
        raise ValueError("Dataset must contain a 'label' column.")

    text_column = next((name for name in TEXT_COLUMNS if name in frame.columns), None)
    if text_column is None:
        raise ValueError("Dataset must contain a 'text_' or 'text' review column.")

    frame = frame.rename(columns={text_column: "review_text"})
    frame["label"] = frame["label"].astype("string").str.strip().str.upper()
    return frame


def validate_dataset(frame):
    """Return an auditable data-quality report without changing any rows."""
    if "review_text" not in frame.columns or "label" not in frame.columns:
        raise ValueError("Expected normalized 'review_text' and 'label' columns.")

    normalized_text = (
        frame["review_text"].astype("string").str.strip().str.lower()
        .str.replace(r"\s+", " ", regex=True)
    )
    usable_text = frame["review_text"].notna() & normalized_text.ne("")
    valid_label = frame["label"].isin(LABEL_MAP)
    text_label_pairs = pd.DataFrame(
        {"text": normalized_text[usable_text & valid_label],
         "label": frame.loc[usable_text & valid_label, "label"]}
    )
    conflicting_texts = int(
        (text_label_pairs.groupby("text")["label"].nunique() > 1).sum()
    )

    labels = frame["label"].value_counts(dropna=False).to_dict()
    return {
        "rows": int(len(frame)),
        "columns": list(frame.columns),
        "missing_values_by_column": {
            str(column): int(count)
            for column, count in frame.isna().sum().items()
        },
        "blank_review_text_rows": int((~usable_text).sum()),
        "unknown_or_missing_label_rows": int((~valid_label).sum()),
        "label_counts": {str(label): int(count) for label, count in labels.items()},
        "exact_duplicate_rows_after_first": int(frame.duplicated().sum()),
        "duplicate_normalized_review_texts_after_first": int(
            normalized_text[usable_text].duplicated().sum()
        ),
        "review_texts_with_conflicting_labels": conflicting_texts,
        "label_mapping": LABEL_MAP,
    }


def prepare_splits(frame, seed=42, *, return_metadata=False):
    """Create deterministic, group-disjoint train/validation/test frames.

    Uses 20 stratified group folds (three each for validation and test) when
    data volume permits, yielding approximately 70/15/15 partitions.
    """
    report = validate_dataset(frame)
    if report["blank_review_text_rows"] or report["unknown_or_missing_label_rows"]:
        raise ValueError(
            "Resolve blank review text or missing/unknown labels before splitting. "
            f"Validation report: {json.dumps(report, ensure_ascii=False)}"
        )
    if report["review_texts_with_conflicting_labels"]:
        raise ValueError(
            "The same normalized review text has conflicting labels; resolve these "
            "records before splitting."
        )

    clean = frame.copy()
    clean["review_text"] = clean["review_text"].astype("string").str.strip()
    normalized = clean["review_text"].str.lower().str.replace(r"\s+", " ", regex=True)
    clean = clean.loc[~normalized.duplicated()].copy()
    clean["label_id"] = clean["label"].map(LABEL_MAP).astype("int64")
    group_ids, grouping_report = near_duplicate_groups(clean["review_text"].astype(str).tolist(), seed=seed)
    clean["duplicate_group_id"] = group_ids
    grouped = clean.groupby("label")["duplicate_group_id"].nunique()
    too_small = grouped.loc[lambda counts: counts < 3]
    if not too_small.empty:
        raise ValueError("At least three independent review groups per label are required for grouped splitting.")

    split_count = min(20, int(grouped.min()), int(clean["duplicate_group_id"].nunique()))
    fold_count = max(1, round(split_count * 0.15))
    if fold_count * 2 >= split_count:
        fold_count = max(1, (split_count - 1) // 2)
    stratified_groups = StratifiedGroupKFold(
        n_splits=split_count, shuffle=True, random_state=seed,
    )
    folds = list(stratified_groups.split(
        np.zeros(len(clean)), clean["label_id"].to_numpy(), group_ids,
    ))
    test_indices = np.concatenate([indices for _, indices in folds[:fold_count]])
    validation_indices = np.concatenate([
        indices for _, indices in folds[fold_count:2 * fold_count]
    ])
    selected = set(test_indices.tolist()) | set(validation_indices.tolist())
    train_indices = np.asarray([i for i in range(len(clean)) if i not in selected], dtype=int)
    train = clean.iloc[train_indices].reset_index(drop=True)
    validation = clean.iloc[validation_indices].reset_index(drop=True)
    test = clean.iloc[test_indices].reset_index(drop=True)
    if any(part["label_id"].nunique() != len(LABEL_MAP) for part in (train, validation, test)):
        raise ValueError("Grouped split could not preserve both classes in all three partitions.")
    grouping_report.update({
        "split_method": "StratifiedGroupKFold; near-duplicate groups kept in one partition",
        "split_folds": split_count,
        "folds_per_validation_or_test": fold_count,
        "groups_with_conflicting_labels": int((clean.groupby("duplicate_group_id")["label_id"].nunique() > 1).sum()),
        "split_group_counts": {name: int(part["duplicate_group_id"].nunique())
                               for name, part in (("train", train), ("validation", validation), ("test", test))},
    })
    result = (train, validation, test)
    if return_metadata:
        return (*result, grouping_report)
    return result


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("dataset", help="Path to the source Salminen CSV")
    parser.add_argument("--output-dir", default="data/splits")
    parser.add_argument("--seed", type=int, default=42)
    args = parser.parse_args()

    frame = load_dataset(args.dataset)
    report = validate_dataset(frame)
    train, validation, test, grouping_report = prepare_splits(
        frame, seed=args.seed, return_metadata=True,
    )

    output_dir = Path(args.output_dir)
    output_dir.mkdir(parents=True, exist_ok=True)
    for name, split in (("train", train), ("validation", validation), ("test", test)):
        split.to_csv(output_dir / f"{name}.csv", index=False)

    report["split_seed"] = args.seed
    report["near_duplicate_grouping"] = grouping_report
    report["split_rows"] = {
        "train": len(train), "validation": len(validation), "test": len(test)
    }
    report["split_label_counts"] = {
        name: split["label"].value_counts().to_dict()
        for name, split in (("train", train), ("validation", validation), ("test", test))
    }
    report["output_dir"] = str(output_dir.resolve())
    dataset_path = Path(args.dataset).resolve()
    report["source_file"] = {
        "path": str(dataset_path.relative_to(PROJECT_ROOT)) if dataset_path.is_relative_to(PROJECT_ROOT) else str(dataset_path),
        "bytes": dataset_path.stat().st_size,
        "sha256": hashlib.sha256(dataset_path.read_bytes()).hexdigest(),
        "license_reference": "OSF dataset record: CC BY 4.0; see ml/DATASET.md",
    }
    if output_dir.resolve().is_relative_to(PROJECT_ROOT):
        report["output_dir"] = str(output_dir.resolve().relative_to(PROJECT_ROOT))
    (output_dir / "validation_report.json").write_text(
        json.dumps(report, indent=2, ensure_ascii=False), encoding="utf-8"
    )
    print(json.dumps(report, indent=2, ensure_ascii=False))


if __name__ == "__main__":
    main()
