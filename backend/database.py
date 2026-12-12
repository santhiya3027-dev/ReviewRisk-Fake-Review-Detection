"""SQLite persistence with additive, data-preserving schema upgrades."""
import os
import hashlib
import re
import unicodedata
from datetime import datetime, timezone
from pathlib import Path

from sqlalchemy import (Column, DateTime, Float, Integer, String, Text, create_engine,
                        inspect, text)
from sqlalchemy.orm import declarative_base, sessionmaker
from dotenv import load_dotenv

PROJECT_ROOT = Path(__file__).resolve().parents[1]
load_dotenv(PROJECT_ROOT / ".env")
database_override = Path(os.getenv("REVIEWRISK_DB_PATH", "reviews.db"))
DATABASE_PATH = (database_override if database_override.is_absolute() else PROJECT_ROOT / database_override).resolve()
DATABASE_URL = os.getenv("REVIEWRISK_DATABASE_URL", f"sqlite:///{DATABASE_PATH.as_posix()}")
DATABASE_PATH.parent.mkdir(parents=True, exist_ok=True)
engine = create_engine(DATABASE_URL, connect_args={"check_same_thread": False})
SessionLocal = sessionmaker(bind=engine, expire_on_commit=False)
Base = declarative_base()


def normalized_review_hash(review_text):
    normalized = re.sub(r"\s+", " ", unicodedata.normalize("NFKC", review_text).strip()).casefold()
    return hashlib.sha256(normalized.encode("utf-8")).hexdigest()


class ReviewLog(Base):
    __tablename__ = "review_logs"

    id = Column(Integer, primary_key=True, index=True)
    review_text = Column(String, nullable=False)
    prediction = Column(String, nullable=False)
    fake_probability = Column(Float, nullable=False)
    category = Column(String, default="General")
    genuine_probability = Column(Float)
    authenticity = Column(String)
    risk_score = Column(Float)
    confidence_percentage = Column(Float)
    sentiment = Column(String)
    sentiment_score = Column(Float)
    explanations_json = Column(Text)
    normalized_text_hash = Column(String(64), index=True)
    duplicate_similarity = Column(Float, default=0.0)
    classifier = Column(String(100))
    model_version = Column(String(40))
    batch_id = Column(String(36), index=True)
    created_at = Column(DateTime, default=lambda: datetime.now(timezone.utc).replace(tzinfo=None), nullable=False)


def initialize_database():
    """Create missing objects and add columns without dropping existing records."""
    Base.metadata.create_all(bind=engine)
    if "sqlite" not in DATABASE_URL:
        return
    with engine.begin() as connection:
        columns = {column["name"] for column in inspect(engine).get_columns("review_logs")}
        additions = {
            "genuine_probability": "FLOAT",
            "authenticity": "VARCHAR",
            "risk_score": "FLOAT",
            "confidence_percentage": "FLOAT",
            "sentiment": "VARCHAR",
            "sentiment_score": "FLOAT",
            "explanations_json": "TEXT",
            "created_at": "DATETIME",
            "normalized_text_hash": "VARCHAR(64)",
            "duplicate_similarity": "FLOAT DEFAULT 0.0",
            "classifier": "VARCHAR(100)",
            "model_version": "VARCHAR(40)",
            "batch_id": "VARCHAR(36)",
        }
        hash_column_added = "normalized_text_hash" not in columns
        for name, sql_type in additions.items():
            if name not in columns:
                connection.execute(text(f"ALTER TABLE review_logs ADD COLUMN {name} {sql_type}"))
        connection.execute(text("CREATE INDEX IF NOT EXISTS ix_review_logs_normalized_text_hash ON review_logs (normalized_text_hash)"))
        connection.execute(text("CREATE INDEX IF NOT EXISTS ix_review_logs_batch_id ON review_logs (batch_id)"))
        if hash_column_added:
            old_rows = connection.execute(text("SELECT id, review_text FROM review_logs WHERE review_text IS NOT NULL"))
            for row_id, review_text in old_rows:
                digest = normalized_review_hash(review_text)
                connection.execute(text("UPDATE review_logs SET normalized_text_hash = :digest WHERE id = :row_id"),
                                   {"digest": digest, "row_id": row_id})


initialize_database()
