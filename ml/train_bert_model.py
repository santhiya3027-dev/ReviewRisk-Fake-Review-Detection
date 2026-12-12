"""Fine-tune a fresh DistilBERT on prepared splits without touching restored weights.

Run: python -m ml.train_bert_model --splits data/splits
The default output is a separate folder: models/fake_review_bert_retrained.
"""
import argparse
import json
from pathlib import Path

import numpy as np
import pandas as pd
from datasets import Dataset
from sklearn.metrics import accuracy_score, f1_score, precision_score, recall_score
from transformers import (DataCollatorWithPadding, DistilBertForSequenceClassification,
                          DistilBertTokenizerFast, Trainer, TrainingArguments, set_seed)

from ml.data_pipeline import LABEL_MAP
from ml.predict import MODEL_PATH


def _load_split(path):
    frame = pd.read_csv(path)
    if not {"review_text", "label_id"}.issubset(frame.columns):
        raise ValueError(f"{path} must contain review_text and label_id; regenerate splits first.")
    if frame.review_text.isna().any() or frame.label_id.isna().any():
        raise ValueError(f"{path} contains missing text or labels.")
    if not set(frame.label_id.astype(int).unique()).issubset({0, 1}):
        raise ValueError(f"{path} contains labels outside CG=0 / OR=1.")
    return frame


def _metrics(eval_prediction):
    logits, labels = eval_prediction
    predictions = np.asarray(logits).argmax(axis=1)
    return {"accuracy": float(accuracy_score(labels, predictions)),
            "precision_macro": float(precision_score(labels, predictions, average="macro", zero_division=0)),
            "recall_macro": float(recall_score(labels, predictions, average="macro", zero_division=0)),
            "f1_macro": float(f1_score(labels, predictions, average="macro", zero_division=0))}


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--splits", default="data/splits")
    parser.add_argument("--base-model", default="distilbert-base-uncased")
    parser.add_argument("--output-dir", default="models/fake_review_bert_retrained")
    parser.add_argument("--epochs", type=float, default=2.0)
    parser.add_argument("--batch-size", type=int, default=16)
    parser.add_argument("--seed", type=int, default=42)
    args = parser.parse_args()

    output = Path(args.output_dir).resolve()
    if output == MODEL_PATH.resolve() or MODEL_PATH.resolve() in output.parents:
        raise ValueError("Refusing to overwrite the verified existing model directory.")
    if output.exists() and any(output.iterdir()):
        raise FileExistsError(f"Output directory is non-empty; choose a new path: {output}")
    split_dir = Path(args.splits)
    train_frame, validation_frame, test_frame = (_load_split(split_dir / f"{n}.csv")
                                                  for n in ("train", "validation", "test"))
    output.mkdir(parents=True, exist_ok=True)
    set_seed(args.seed)
    tokenizer = DistilBertTokenizerFast.from_pretrained(args.base_model)

    def encode(frame):
        records = Dataset.from_dict({"text": frame.review_text.astype(str).tolist(),
                                      "labels": frame.label_id.astype(int).tolist()})
        return records.map(lambda batch: tokenizer(batch["text"], truncation=True, max_length=128), batched=True)

    train_dataset, validation_dataset, test_dataset = map(encode, (train_frame, validation_frame, test_frame))
    model = DistilBertForSequenceClassification.from_pretrained(args.base_model, num_labels=2)
    model.config.id2label = {0: "CG", 1: "OR"}
    model.config.label2id = {"CG": 0, "OR": 1}
    args_training = TrainingArguments(
        output_dir=str(output / "checkpoints"), learning_rate=2e-5,
        per_device_train_batch_size=args.batch_size,
        per_device_eval_batch_size=args.batch_size,
        num_train_epochs=args.epochs, weight_decay=0.01,
        eval_strategy="epoch", save_strategy="no", logging_steps=100,
        seed=args.seed, data_seed=args.seed, report_to="none",
        dataloader_num_workers=0,
    )
    trainer = Trainer(model=model, args=args_training,
                      train_dataset=train_dataset, eval_dataset=validation_dataset,
                      data_collator=DataCollatorWithPadding(tokenizer=tokenizer),
                      processing_class=tokenizer, compute_metrics=_metrics)
    training = trainer.train()
    validation_metrics = trainer.evaluate(eval_dataset=validation_dataset, metric_key_prefix="validation")
    test_metrics = trainer.evaluate(eval_dataset=test_dataset, metric_key_prefix="test")
    trainer.save_model(str(output))
    tokenizer.save_pretrained(output)
    report = {"base_model": args.base_model, "label_mapping": LABEL_MAP,
              "seed": args.seed, "epochs": args.epochs,
              "train_rows": len(train_frame), "validation_rows": len(validation_frame),
              "test_rows": len(test_frame), "training_metrics": training.metrics,
              "validation_metrics": validation_metrics, "test_metrics": test_metrics}
    (output / "training_report.json").write_text(json.dumps(report, indent=2, default=float), encoding="utf-8")
    print(json.dumps(report, indent=2, default=float))


if __name__ == "__main__":
    main()
