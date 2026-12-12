"""Independent lightweight sentiment inference using VADER's lexicon rules."""
from vaderSentiment.vaderSentiment import SentimentIntensityAnalyzer

_analyzer = SentimentIntensityAnalyzer()


def analyze_sentiment(text):
    scores = _analyzer.polarity_scores(text)
    compound = scores["compound"]
    label = "Positive" if compound >= 0.05 else "Negative" if compound <= -0.05 else "Neutral"
    return {"sentiment": label, "sentiment_score": round(compound, 4),
            "sentiment_components": {name: round(scores[key], 4)
                                     for name, key in (("positive", "pos"), ("neutral", "neu"), ("negative", "neg"))}}
