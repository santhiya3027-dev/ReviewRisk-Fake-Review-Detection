"""Extract masked-mean DistilBERT token embeddings from the local model."""
from ml.predict import _load_model


def embed_texts(texts, batch_size=16, max_length=128):
    import torch
    tokenizer, model = _load_model()
    vectors = []
    model.eval()
    with torch.no_grad():
        for start in range(0, len(texts), batch_size):
            batch = tokenizer(texts[start:start + batch_size], return_tensors="pt", padding=True,
                              truncation=True, max_length=max_length)
            hidden = model.distilbert(**batch).last_hidden_state
            mask = batch["attention_mask"].unsqueeze(-1).to(hidden.dtype)
            pooled = (hidden * mask).sum(dim=1) / mask.sum(dim=1).clamp(min=1)
            vectors.append(pooled.cpu().numpy())
    import numpy as np
    return np.concatenate(vectors) if vectors else np.empty((0, model.config.dim), dtype="float32")
