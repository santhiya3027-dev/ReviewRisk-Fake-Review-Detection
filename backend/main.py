"""ReviewRisk API: corpus-label prediction, independent sentiment and history."""
from io import BytesIO
import json
import hmac
import logging
import os
from pathlib import Path
import re
import secrets
import sys
import time
from threading import Lock
from datetime import date, datetime, time as datetime_time, timedelta, timezone
import uuid
from collections import Counter

import pandas as pd
from fastapi import Body, Depends, FastAPI, File, HTTPException, Query, Request, UploadFile
from fastapi.middleware.cors import CORSMiddleware
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from pydantic import BaseModel, Field
from sqlalchemy import case, func

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from backend.database import ReviewLog, SessionLocal, normalized_review_hash
from backend.security import verify_password
from ml.authenticity import classify_authenticity
from ml.predict import MODEL_PATH, predict_review
from ml.sentiment import analyze_sentiment
from ml.features import PROMOTIONAL_TERMS

logger = logging.getLogger("reviewrisk.api")
PROJECT_ROOT = Path(__file__).resolve().parents[1]
app = FastAPI(title="ReviewRisk API", version="1.0.0")
MAX_CSV_BYTES = 10 * 1024 * 1024
MAX_CSV_ROWS = 5000
MAX_REVIEW_CHARS = 10000
cors_origins = [origin.strip() for origin in os.getenv(
    "REVIEWRISK_CORS_ORIGINS", "http://localhost:8080,http://127.0.0.1:8080,http://localhost:5173,http://127.0.0.1:5173"
).split(",") if origin.strip()]
app.add_middleware(CORSMiddleware, allow_origins=cors_origins, allow_credentials=True,
                   allow_methods=["GET", "POST"], allow_headers=["Content-Type", "Authorization"])


class ReviewRequest(BaseModel):
    review: str = Field(min_length=1, max_length=MAX_REVIEW_CHARS)
    category: str = Field(default="General", min_length=1, max_length=100)


class AdminLoginRequest(BaseModel):
    username: str = Field(min_length=1, max_length=128)
    password: str = Field(min_length=1, max_length=256)


ADMIN_TOKEN_TTL_SECONDS = 8 * 60 * 60
_admin_tokens = {}
_admin_token_lock = Lock()
_login_attempts = {}
_login_attempt_lock = Lock()
LOGIN_WINDOW_SECONDS = 60
LOGIN_MAX_ATTEMPTS = 5
_bearer = HTTPBearer(auto_error=False)


def require_admin(credentials: HTTPAuthorizationCredentials | None = Depends(_bearer)):
    if credentials is None or credentials.scheme.lower() != "bearer":
        raise HTTPException(status_code=401, detail="Admin authentication required.", headers={"WWW-Authenticate": "Bearer"})
    with _admin_token_lock:
        expiry = _admin_tokens.get(credentials.credentials)
        if expiry is None or expiry <= time.time():
            _admin_tokens.pop(credentials.credentials, None)
            expiry = None
    if expiry is None:
        raise HTTPException(status_code=401, detail="Admin session is invalid or expired.", headers={"WWW-Authenticate": "Bearer"})
    return True


def generate_explanations(review, authenticity=None):
    """Give transparent stylistic observations without asserting fraud intent."""
    explanations = []
    words = review.split()
    if len(words) < 6:
        explanations.append("The review is very short, so there is limited context for classification.")
    lowered = review.lower()
    if any(term in lowered for term in PROMOTIONAL_TERMS):
        explanations.append("Contains promotional wording; this is a language signal, not proof of deception.")
    if review.count("!") >= 3:
        explanations.append("Uses repeated exclamation marks.")
    if len(words) >= 8 and len(set(word.lower() for word in words)) / len(words) < 0.45:
        explanations.append("Contains substantial repeated vocabulary.")
    tokens = re.findall(r"\b\w+\b", lowered)
    if any(count > 1 for count in Counter(zip(tokens, tokens[1:])).values()):
        explanations.append("Repeats a two-word phrase.")
    if authenticity == "Suspicious":
        explanations.append("Model probability falls in the validation-derived uncertainty interval; human review is recommended.")
    elif authenticity:
        explanations.append(f"The model favors the dataset's {('computer-generated' if authenticity == 'Likely Fake' else 'original-review')} class; dataset labels are not proof of fraud or truthfulness.")
    if not explanations:
        explanations.append("No listed stylistic indicators were found; classification reflects learned corpus patterns and may be wrong.")
    return explanations


def _thresholds():
    selected = os.getenv("REVIEWRISK_CLASSIFIER", "tfidf_linear_svm_calibrated").strip().lower()
    if selected != "distilbert":
        report_path = PROJECT_ROOT / "models" / "baselines" / "comparison_report.json"
        try:
            model_report = json.loads(report_path.read_text(encoding="utf-8"))["models"][selected]
            thresholds = model_report["thresholds"]
            return float(thresholds["low_threshold"]), float(thresholds["high_threshold"])
        except (OSError, ValueError, KeyError, TypeError):
            logger.exception("Could not read thresholds for configured baseline")
            return 0.5, 0.5
    path = MODEL_PATH / "decision_thresholds.json"
    if path.is_file():
        try:
            data = json.loads(path.read_text(encoding="utf-8"))
            return float(data["low_threshold"]), float(data["high_threshold"])
        except (OSError, ValueError, KeyError, TypeError):
            logger.exception("Could not read calibrated decision thresholds")
    # Until validation calibration is available, the API abstains only at the
    # exact tie boundary instead of inventing a wider uncertainty interval.
    return 0.5, 0.5


def analyze_one(review, category="General"):
    result = predict_review(review)
    result.setdefault("classifier", os.getenv("REVIEWRISK_CLASSIFIER", "tfidf_linear_svm_calibrated").strip().lower())
    low, high = _thresholds()
    interpretation = classify_authenticity(result["computer_generated_probability"], low, high)
    sentiment = analyze_sentiment(review)
    result.update(interpretation)
    result["prediction"] = "Fake Review" if result["dataset_label"] == "CG" else "Genuine Review"
    result.update(sentiment)
    result["explanations"] = generate_explanations(
        review, result["authenticity"]
    )
    result["heuristic_explanations"] = list(result["explanations"])
    result["category"] = category
    result["interpretation_note"] = (
        "CG means Computer Generated and OR means Original Review in the Salminen corpus; "
        "these labels do not establish fraudulent intent or factual truth."
    )
    return result


def _persist(db, review, category, result, batch_id=None):
    db.add(ReviewLog(
        review_text=review, prediction=result["prediction"],
        fake_probability=result["computer_generated_probability"], category=category,
        genuine_probability=result["original_review_probability"],
        authenticity=result["authenticity"], risk_score=result["risk_score"],
        confidence_percentage=result["confidence_percentage"], sentiment=result["sentiment"],
        sentiment_score=result["sentiment_score"],
        explanations_json=json.dumps(result["explanations"], ensure_ascii=False),
        normalized_text_hash=normalized_review_hash(review),
        duplicate_similarity=result.get("duplicate_similarity", 0.0),
        classifier=result.get("classifier"), model_version=result.get("model_version"), batch_id=batch_id,
    ))


def _annotate_duplicate(db, review, result):
    digest = normalized_review_hash(review)
    duplicate = db.query(ReviewLog.id).filter(ReviewLog.normalized_text_hash == digest).first() is not None
    result["duplicate_similarity"] = 1.0 if duplicate else 0.0
    if duplicate:
        result["explanations"].append(
            "An exact match after case and whitespace normalization exists in analysis history; this does not establish authenticity or deception."
        )


@app.get("/")
def home():
    return {"message": "ReviewRisk API Running", "label_mapping": {"CG": 0, "OR": 1}}


@app.get("/health")
def health():
    selected = os.getenv("REVIEWRISK_CLASSIFIER", "tfidf_linear_svm_calibrated").strip().lower()
    if selected == "distilbert":
        model_file = MODEL_PATH / "model.safetensors"
        try:
            with model_file.open("rb") as stream:
                model_available = model_file.stat().st_size > 1_000_000 and b"git-lfs.github.com/spec/v1" not in stream.read(128)
        except OSError:
            model_available = False
    elif selected in {"tfidf_logistic_regression", "tfidf_linear_svm_calibrated"}:
        model_available = (PROJECT_ROOT / "models" / "baselines" / f"{selected}.joblib").is_file() and (PROJECT_ROOT / "models" / "baselines" / "tfidf_vectorizer.joblib").is_file()
    elif selected == "random_forest_hashed_linguistic":
        model_available = (PROJECT_ROOT / "models" / "baselines" / f"{selected}.joblib").is_file()
    else:
        model_available = False
    return {"status": "ok", "classifier": selected,
            "classifier_available": model_available,
            "distilbert_weights_present": (MODEL_PATH / "model.safetensors").is_file()}


@app.post("/admin/login")
def admin_login(payload: AdminLoginRequest, request: Request):
    client_key = request.client.host if request.client else "unknown"
    now = time.time()
    with _login_attempt_lock:
        attempts = [stamp for stamp in _login_attempts.get(client_key, []) if now - stamp < LOGIN_WINDOW_SECONDS]
        if len(attempts) >= LOGIN_MAX_ATTEMPTS:
            _login_attempts[client_key] = attempts
            raise HTTPException(status_code=429, detail="Too many login attempts. Try again shortly.", headers={"Retry-After": str(max(1, int(LOGIN_WINDOW_SECONDS - (now - attempts[0]))) )})
        attempts.append(now)
        _login_attempts[client_key] = attempts
    configured_username = os.getenv("REVIEWRISK_ADMIN_USERNAME", "")
    configured_password_hash = os.getenv("REVIEWRISK_ADMIN_PASSWORD_HASH", "")
    if not configured_username or not configured_password_hash:
        raise HTTPException(status_code=503, detail="Admin login is not configured on this server.")
    valid_user = hmac.compare_digest(payload.username, configured_username)
    valid_password = verify_password(payload.password, configured_password_hash)
    if not (valid_user and valid_password):
        raise HTTPException(status_code=401, detail="Invalid username or password.")
    with _admin_token_lock:
        for token, expiry in list(_admin_tokens.items()):
            if expiry <= now:
                _admin_tokens.pop(token, None)
        _login_attempts.pop(client_key, None)
    token = secrets.token_urlsafe(32)
    with _admin_token_lock:
        _admin_tokens[token] = now + ADMIN_TOKEN_TTL_SECONDS
    return {"access_token": token, "token_type": "bearer", "expires_in": ADMIN_TOKEN_TTL_SECONDS}


@app.post("/admin/logout")
def admin_logout(credentials: HTTPAuthorizationCredentials | None = Depends(_bearer), _admin=Depends(require_admin)):
    if credentials is not None:
        with _admin_token_lock:
            _admin_tokens.pop(credentials.credentials, None)
    return {"status": "logged_out"}


@app.post("/detect-review")
def detect_review(
    payload: ReviewRequest | None = Body(default=None),
    review: str | None = Query(default=None, min_length=1, max_length=MAX_REVIEW_CHARS),
    category: str | None = Query(default=None, min_length=1, max_length=100),
):
    # Keep the existing query-string API working while supporting normal JSON POSTs.
    raw_review = payload.review if payload is not None else review
    raw_category = payload.category if payload is not None else (category or "General")
    if raw_review is None or not raw_review.strip():
        raise HTTPException(status_code=422, detail="Review text cannot be blank.")
    if not raw_category.strip():
        raise HTTPException(status_code=422, detail="Category cannot be blank.")
    raw_review, raw_category = raw_review.strip(), raw_category.strip()
    try:
        result = analyze_one(raw_review, raw_category)
    except RuntimeError as exc:
        logger.error("Review model unavailable: %s", exc)
        raise HTTPException(status_code=503, detail="The review classification model is unavailable.") from exc
    except Exception as exc:
        logger.exception("Review analysis failed")
        raise HTTPException(status_code=500, detail="Review analysis failed.") from exc
    db = SessionLocal()
    try:
        _annotate_duplicate(db, raw_review, result)
        _persist(db, raw_review, raw_category, result)
        db.commit()
    except Exception as exc:
        db.rollback()
        logger.exception("Could not store analysis")
        raise HTTPException(status_code=500, detail="Analysis could not be stored.") from exc
    finally:
        db.close()
    return result


@app.post("/analyze-csv")
async def analyze_csv(file: UploadFile = File(...)):
    if not file.filename or Path(file.filename).name != file.filename or Path(file.filename).suffix.lower() != ".csv":
        raise HTTPException(status_code=400, detail="Upload a .csv file.")
    contents = await file.read(MAX_CSV_BYTES + 1)
    if len(contents) > MAX_CSV_BYTES:
        raise HTTPException(status_code=413, detail="CSV file exceeds the 10 MB limit.")
    try:
        df = pd.read_csv(BytesIO(contents), encoding="utf-8-sig")
    except (pd.errors.ParserError, UnicodeDecodeError, ValueError) as exc:
        raise HTTPException(status_code=400, detail="Invalid CSV file or unsupported text encoding.") from exc
    text_column = "text" if "text" in df.columns else "text_" if "text_" in df.columns else None
    if text_column is None:
        raise HTTPException(status_code=422, detail="CSV must contain a 'text' or 'text_' column.")
    if df.empty:
        raise HTTPException(status_code=422, detail="CSV contains no review rows.")
    if len(df) > MAX_CSV_ROWS:
        raise HTTPException(status_code=413, detail=f"CSV exceeds the {MAX_CSV_ROWS}-row limit.")
    invalid_rows = [int(i) + 2 for i, value in df[text_column].items()
                    if pd.isna(value) or not str(value).strip()]
    if invalid_rows:
        preview = ", ".join(map(str, invalid_rows[:10]))
        raise HTTPException(status_code=422, detail=f"Blank review text in CSV row(s): {preview}")
    if df[text_column].astype(str).str.len().gt(MAX_REVIEW_CHARS).any():
        raise HTTPException(status_code=422, detail=f"Review text exceeds {MAX_REVIEW_CHARS} characters.")

    db = SessionLocal()
    results = []
    batch_id = uuid.uuid4().hex
    try:
        for idx, value in df[text_column].items():
            review = str(value).strip()
            category = str(df.iloc[idx]["category"]).strip() if "category" in df.columns and pd.notna(df.iloc[idx]["category"]) else "General"
            try:
                result = analyze_one(review, category)
            except RuntimeError as exc:
                logger.error("Review model unavailable during CSV batch: %s", exc)
                raise HTTPException(status_code=503, detail="The review classification model is unavailable.") from exc
            _annotate_duplicate(db, review, result)
            result["batch_id"] = batch_id
            _persist(db, review, category, result, batch_id=batch_id)
            results.append(result)
        db.commit()
    except HTTPException:
        db.rollback()
        raise
    except Exception as exc:
        db.rollback()
        logger.exception("CSV analysis failed")
        raise HTTPException(status_code=500, detail="CSV analysis failed; no batch rows were stored.") from exc
    finally:
        db.close()

    fake_count = sum(r["dataset_label"] == "CG" for r in results)
    genuine_count = len(results) - fake_count
    counts = {name: sum(r["authenticity"] == name for r in results)
              for name in ("Likely Genuine", "Suspicious", "Likely Fake")}
    sentiment_counts = {name: sum(r["sentiment"] == name for r in results)
                        for name in ("Positive", "Negative", "Neutral")}
    return {"batch_id": batch_id, "total_reviews": len(results), "fake_reviews": fake_count,
            "genuine_reviews": genuine_count,
            "fake_percentage": round(fake_count / len(results) * 100, 2),
            "authenticity_counts": counts, "sentiment_counts": sentiment_counts,
            "results": results}


@app.get("/review-logs")
def get_review_logs(
    limit: int = Query(50, ge=1, le=200), offset: int = Query(0, ge=0),
    search: str | None = Query(None, max_length=200),
    dataset_label: str | None = Query(None, pattern="^(CG|OR|cg|or|fake|genuine)$"),
    category: str | None = Query(None, min_length=1, max_length=100),
    authenticity: str | None = Query(None, pattern="^(Likely Genuine|Suspicious|Likely Fake)$"),
    sentiment: str | None = Query(None, pattern="^(Positive|Negative|Neutral)$"),
    start_date: date | None = Query(None), end_date: date | None = Query(None),
    _admin=Depends(require_admin),
):
    if start_date and end_date and start_date > end_date:
        raise HTTPException(status_code=422, detail="start_date must be on or before end_date.")
    db = SessionLocal()
    try:
        query = db.query(ReviewLog)
        if search and search.strip():
            query = query.filter(ReviewLog.review_text.ilike(f"%{search.strip()}%"))
        if dataset_label and dataset_label.lower() in {"cg", "fake"}:
            query = query.filter(ReviewLog.prediction == "Fake Review")
        elif dataset_label:
            query = query.filter(ReviewLog.prediction == "Genuine Review")
        if category:
            query = query.filter(ReviewLog.category == category)
        if authenticity:
            query = query.filter(ReviewLog.authenticity == authenticity)
        if sentiment:
            query = query.filter(ReviewLog.sentiment == sentiment)
        if start_date:
            query = query.filter(ReviewLog.created_at >= datetime.combine(start_date, datetime_time.min))
        if end_date:
            query = query.filter(ReviewLog.created_at < datetime.combine(end_date + timedelta(days=1), datetime_time.min))
        logs = query.order_by(ReviewLog.id.desc()).offset(offset).limit(limit).all()
        return [{"id": log.id, "review_text": log.review_text, "prediction": log.prediction,
                 "fake_probability": log.fake_probability, "genuine_probability": log.genuine_probability,
                 "category": log.category, "authenticity": log.authenticity,
                 "risk_score": log.risk_score, "confidence_percentage": log.confidence_percentage,
                 "sentiment": log.sentiment, "sentiment_score": log.sentiment_score,
                 "duplicate_similarity": log.duplicate_similarity,
                 "classifier": log.classifier, "model_version": log.model_version,
                 "batch_id": log.batch_id,
                 "explanations": json.loads(log.explanations_json or "[]"),
                 "created_at": log.created_at.isoformat() if log.created_at else None} for log in logs]
    finally:
        db.close()


@app.get("/batch-history")
def get_batch_history(limit: int = Query(50, ge=1, le=200), offset: int = Query(0, ge=0), _admin=Depends(require_admin)):
    db = SessionLocal()
    try:
        rows = db.query(
            ReviewLog.batch_id, func.count(ReviewLog.id), func.min(ReviewLog.created_at),
            func.max(ReviewLog.classifier), func.max(ReviewLog.model_version),
        ).filter(ReviewLog.batch_id.isnot(None)).group_by(ReviewLog.batch_id).order_by(
            func.min(ReviewLog.created_at).desc()
        ).offset(offset).limit(limit).all()
        return [{"batch_id": batch_id, "total_reviews": total,
                 "created_at": created_at.isoformat() if created_at else None,
                 "classifier": classifier, "model_version": model_version}
                for batch_id, total, created_at, classifier, model_version in rows]
    finally:
        db.close()


@app.get("/analytics/summary")
def analytics_summary(_admin=Depends(require_admin)):
    """Aggregate complete persisted history; dashboard counts are never sample estimates."""
    db = SessionLocal()
    try:
        total = db.query(func.count(ReviewLog.id)).scalar() or 0
        cg = db.query(func.count(ReviewLog.id)).filter(ReviewLog.prediction == "Fake Review").scalar() or 0
        average_risk = db.query(func.avg(ReviewLog.risk_score)).scalar()
        authenticity = {name: count for name, count in db.query(
            ReviewLog.authenticity, func.count(ReviewLog.id)
        ).group_by(ReviewLog.authenticity).all() if name}
        sentiment = {name: count for name, count in db.query(
            ReviewLog.sentiment, func.count(ReviewLog.id)
        ).group_by(ReviewLog.sentiment).all() if name}
        risk_ranges = [(i / 10, (i + 1) / 10) for i in range(10)]
        risk_distribution = []
        for low, high in risk_ranges:
            count = db.query(func.count(ReviewLog.id)).filter(
                ReviewLog.fake_probability >= low,
                (ReviewLog.fake_probability < high) if high < 1 else (ReviewLog.fake_probability <= high),
            ).scalar() or 0
            risk_distribution.append({"range": f"{int(low * 100)}-{int(high * 100)}%", "count": count})
        today = datetime.now(timezone.utc).date()
        first_day = today - timedelta(days=29)
        daily_rows = db.query(
            func.date(ReviewLog.created_at), func.count(ReviewLog.id),
            func.sum(case((ReviewLog.prediction == "Fake Review", 1), else_=0)),
        ).filter(ReviewLog.created_at >= datetime.combine(first_day, datetime_time.min)).group_by(
            func.date(ReviewLog.created_at)
        ).all()
        daily_by_date = {str(day): (int(count), int(cg_count or 0)) for day, count, cg_count in daily_rows}
        daily_trends = []
        for day_offset in range(30):
            current_day = first_day + timedelta(days=day_offset)
            count, daily_cg = daily_by_date.get(current_day.isoformat(), (0, 0))
            daily_trends.append({"date": current_day.isoformat(), "total": count,
                                 "computer_generated": daily_cg, "original_review": count - daily_cg})
        return {"total": total, "computer_generated": cg, "original_review": total - cg,
                "cg_rate_percentage": round(cg / total * 100, 2) if total else 0,
                "average_risk_score": round(float(average_risk), 2) if average_risk is not None else 0,
                "authenticity_counts": authenticity, "sentiment_counts": sentiment,
                "risk_distribution": risk_distribution, "daily_trends": daily_trends}
    finally:
        db.close()


@app.get("/model-comparison")
def model_comparison(_admin=Depends(require_admin)):
    """Return saved held-out evaluation metrics; this endpoint never runs inference."""
    baseline_path = PROJECT_ROOT / "models" / "baselines" / "comparison_report.json"
    bert_path = PROJECT_ROOT / "models" / "results" / "distilbert_evaluation.json"
    try:
        baseline_report = json.loads(baseline_path.read_text(encoding="utf-8"))
        bert_report = json.loads(bert_path.read_text(encoding="utf-8"))
        models = []
        for name, metrics in baseline_report["models"].items():
            models.append({"classifier": name, "test_metrics": metrics})
        models.append({"classifier": "distilbert", "test_metrics": bert_report["test_metrics"]})
    except (OSError, ValueError, KeyError, TypeError) as exc:
        logger.exception("Saved model evaluation reports are unavailable")
        raise HTTPException(status_code=503, detail="Model comparison reports are unavailable.") from exc
    return {
        "dataset": "Salminen product review corpus",
        "split_method": "Seeded, stratified, exact-deduplicated and near-duplicate-grouped partitions",
        "label_mapping": {"CG": 0, "OR": 1},
        "test_rows": baseline_report["test_rows"],
        "selected_classifier": os.getenv("REVIEWRISK_CLASSIFIER", "tfidf_linear_svm_calibrated").strip().lower(),
        "selection_basis": "Validation-only model selection; held-out test results are descriptive and were not used to select the serving classifier.",
        "models": models,
    }


@app.get("/fake-review-categories")
def fake_review_categories(_admin=Depends(require_admin)):
    db = SessionLocal()
    try:
        logs = db.query(ReviewLog).filter(ReviewLog.prediction == "Fake Review").all()
        counts = {}
        for log in logs:
            category = log.category or "General"
            counts[category] = counts.get(category, 0) + 1
        return [{"category": name, "count": count} for name, count in counts.items()]
    finally:
        db.close()
