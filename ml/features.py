"""Transparent linguistic indicators; these are signals, not fraud proof."""
import re
from collections import Counter

import numpy as np
from sklearn.feature_extraction.text import TfidfVectorizer


PROMOTIONAL_TERMS = ("buy now", "must buy", "highly recommend", "best ever", "perfect", "amazing", "incredible", "five stars")


def linguistic_features(texts):
    rows = []
    for text in texts:
        words = re.findall(r"\b\w+\b", text.lower())
        counts = Counter(words)
        repeated = sum(count - 1 for count in counts.values() if count > 1)
        bigrams = list(zip(words, words[1:]))
        repeated_bigrams = sum(count - 1 for count in Counter(bigrams).values() if count > 1)
        rows.append([
            len(text), len(words), len(set(words)) / max(1, len(words)),
            repeated / max(1, len(words)), repeated_bigrams / max(1, len(bigrams)),
            text.count("!") / max(1, len(text)),
            text.count("?") / max(1, len(text)), sum(c.isupper() for c in text) / max(1, len(text)),
            sum(text.count(term) for term in PROMOTIONAL_TERMS),
        ])
    return np.asarray(rows, dtype=np.float32)


def make_tfidf():
    return TfidfVectorizer(ngram_range=(1, 2), min_df=2, max_features=100_000,
                           strip_accents="unicode", sublinear_tf=True)
