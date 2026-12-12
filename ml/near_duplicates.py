"""Deterministic MinHash/LSH candidate detection for near-duplicate reviews."""
from collections import defaultdict
from itertools import combinations
import hashlib
import re

import numpy as np


SHINGLE_SIZE = 3
SIGNATURE_SIZE = 64
BAND_ROWS = 4
DEFAULT_JACCARD_THRESHOLD = 0.85


def _shingles(text):
    words = re.findall(r"\w+", str(text).casefold())
    if len(words) < SHINGLE_SIZE:
        grams = {tuple(words)}
    else:
        grams = {tuple(words[i:i + SHINGLE_SIZE]) for i in range(len(words) - SHINGLE_SIZE + 1)}
    return np.fromiter(
        (int.from_bytes(hashlib.blake2b(" ".join(gram).encode("utf-8"), digest_size=8).digest(), "little")
         for gram in grams), dtype=np.uint64,
    )


class _UnionFind:
    def __init__(self, size):
        self.parent = list(range(size))
        self.rank = [0] * size

    def find(self, value):
        while self.parent[value] != value:
            self.parent[value] = self.parent[self.parent[value]]
            value = self.parent[value]
        return value

    def union(self, left, right):
        left, right = self.find(left), self.find(right)
        if left == right:
            return
        if self.rank[left] < self.rank[right]:
            left, right = right, left
        self.parent[right] = left
        if self.rank[left] == self.rank[right]:
            self.rank[left] += 1


def near_duplicate_groups(texts, *, seed=42, jaccard_threshold=DEFAULT_JACCARD_THRESHOLD):
    """Return stable connected-component IDs and an audit report.

    Characterization uses word trigrams and 64-permutation MinHash. Sixteen
    four-row LSH bands generate candidate pairs; exact shingle Jaccard decides
    which pairs are joined. This is a scalable approximation, not semantic
    paraphrase detection.
    """
    if not 0 < jaccard_threshold <= 1:
        raise ValueError("jaccard_threshold must be in (0, 1].")
    text_values = [str(value) for value in texts]
    count = len(text_values)
    if count == 0:
        return np.asarray([], dtype=np.int64), {
            "method": "word-trigram MinHash/LSH candidate search plus exact Jaccard",
            "similarity_threshold": jaccard_threshold, "candidate_pairs": 0,
            "near_duplicate_pairs": 0, "near_duplicate_groups": 0,
            "largest_group_size": 0,
        }

    shingle_hashes = [_shingles(value) for value in text_values]
    rng = np.random.default_rng(seed)
    max_uint64 = np.iinfo(np.uint64).max
    coefficients_a = rng.integers(1, max_uint64, size=SIGNATURE_SIZE, dtype=np.uint64)
    coefficients_b = rng.integers(0, max_uint64, size=SIGNATURE_SIZE, dtype=np.uint64)
    signatures = np.full((count, SIGNATURE_SIZE), max_uint64, dtype=np.uint64)
    for index, hashes in enumerate(shingle_hashes):
        if hashes.size:
            signatures[index] = (
                hashes[:, None] * coefficients_a[None, :] + coefficients_b[None, :]
            ).min(axis=0)

    buckets = defaultdict(list)
    bands = SIGNATURE_SIZE // BAND_ROWS
    for index in range(count):
        for band in range(bands):
            key = (band, signatures[index, band * BAND_ROWS:(band + 1) * BAND_ROWS].tobytes())
            buckets[key].append(index)

    candidate_pairs = set()
    for members in buckets.values():
        if len(members) > 1:
            candidate_pairs.update(combinations(members, 2))

    union_find = _UnionFind(count)
    confirmed_pairs = 0
    shingle_sets = [set(map(int, values)) for values in shingle_hashes]
    for left, right in candidate_pairs:
        left_set, right_set = shingle_sets[left], shingle_sets[right]
        union_size = len(left_set | right_set)
        similarity = len(left_set & right_set) / union_size if union_size else 1.0
        if similarity >= jaccard_threshold:
            union_find.union(left, right)
            confirmed_pairs += 1

    root_to_group = {}
    group_ids = np.empty(count, dtype=np.int64)
    for index in range(count):
        root = union_find.find(index)
        if root not in root_to_group:
            root_to_group[root] = len(root_to_group)
        group_ids[index] = root_to_group[root]
    group_sizes = np.bincount(group_ids)
    report = {
        "method": "word-trigram MinHash/LSH candidate search plus exact Jaccard",
        "shingle_size_words": SHINGLE_SIZE,
        "signature_size": SIGNATURE_SIZE,
        "lsh_bands": bands,
        "rows_per_band": BAND_ROWS,
        "similarity_metric": "Jaccard over unique word trigrams",
        "similarity_threshold": jaccard_threshold,
        "candidate_pairs": len(candidate_pairs),
        "near_duplicate_pairs": confirmed_pairs,
        "near_duplicate_groups": int((group_sizes > 1).sum()),
        "largest_group_size": int(group_sizes.max()),
    }
    return group_ids, report
