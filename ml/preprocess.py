"""Conservative text normalization shared by ReviewRisk feature pipelines."""
import re
import unicodedata


def normalize_review(text: str) -> str:
    """Normalize Unicode and whitespace without erasing sentiment or style cues."""
    if not isinstance(text, str):
        raise TypeError("Review text must be a string.")
    text = unicodedata.normalize("NFKC", text)
    text = text.replace("\x00", " ")
    return re.sub(r"\s+", " ", text).strip()
