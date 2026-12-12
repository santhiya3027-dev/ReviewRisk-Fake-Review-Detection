import secrets

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker
from sqlalchemy.pool import StaticPool

from backend import main
from backend.database import Base, ReviewLog
from backend.security import hash_password


@pytest.fixture
def client(monkeypatch):
    with main._login_attempt_lock:
        main._login_attempts.clear()
    with main._admin_token_lock:
        main._admin_tokens.clear()
    test_password = secrets.token_urlsafe(24)
    monkeypatch.setenv("REVIEWRISK_ADMIN_USERNAME", "test-admin")
    monkeypatch.setenv("REVIEWRISK_ADMIN_PASSWORD_HASH", hash_password(test_password))
    engine = create_engine("sqlite://", connect_args={"check_same_thread": False}, poolclass=StaticPool)
    Base.metadata.create_all(engine)
    testing_session = sessionmaker(bind=engine, expire_on_commit=False)
    monkeypatch.setattr(main, "SessionLocal", testing_session)
    monkeypatch.setattr(main, "predict_review", lambda text: {
        "review": text, "prediction": "Fake Review", "dataset_label": "CG",
        "dataset_label_meaning": "Computer Generated", "computer_generated_probability": 0.82,
        "original_review_probability": 0.18, "fake_probability": 0.82, "genuine_probability": 0.18,
        "classifier": "test-classifier", "model_version": "sha256:test-version",
    })
    monkeypatch.setattr(main, "_thresholds", lambda: (0.2, 0.8))
    with TestClient(main.app) as test_client:
        login = test_client.post("/admin/login", json={"username": "test-admin", "password": test_password})
        assert login.status_code == 200
        test_client.headers.update({"Authorization": f"Bearer {login.json()['access_token']}"})
        yield test_client, testing_session
    engine.dispose()


def test_json_and_legacy_query_review_endpoint_persists_complete_result(client):
    http, db_session = client
    response = http.post("/detect-review", json={"review": "Great product and works well.", "category": "Electronics"})
    assert response.status_code == 200
    body = response.json()
    assert body["dataset_label"] == "CG"
    assert body["risk_score"] == 82.0
    assert body["sentiment"] == "Positive"
    assert db_session().query(ReviewLog).count() == 1
    legacy = http.post("/detect-review?review=Fine%20product&category=Other")
    assert legacy.status_code == 200


def test_actual_fastapi_to_distilbert_and_sqlite_flow(client, monkeypatch):
    http, db_session = client
    from ml.predict import predict_review
    monkeypatch.setenv("REVIEWRISK_CLASSIFIER", "distilbert")
    monkeypatch.setattr(main, "predict_review", predict_review)
    response = http.post("/detect-review", json={
        "review": "The product arrived safely and works as expected.",
        "category": "Test",
    })
    assert response.status_code == 200
    result = response.json()
    assert result["dataset_label"] in {"CG", "OR"}
    assert result["dataset_label_meaning"] in {"Computer Generated", "Original Review"}
    assert abs(result["computer_generated_probability"] + result["original_review_probability"] - 1) < 0.01
    assert result["sentiment"] in {"Positive", "Negative", "Neutral"}
    saved = db_session().query(ReviewLog).one()
    assert saved.fake_probability == result["computer_generated_probability"]


def test_actual_fastapi_to_selected_svm_and_sqlite_flow(client, monkeypatch):
    http, db_session = client
    from ml.predict import predict_review
    monkeypatch.setenv("REVIEWRISK_CLASSIFIER", "tfidf_linear_svm_calibrated")
    monkeypatch.setattr(main, "predict_review", predict_review)
    response = http.post("/detect-review", json={
        "review": "The package fits the device and arrived in good condition.",
        "category": "Test",
    })
    assert response.status_code == 200
    result = response.json()
    assert result["classifier"] == "tfidf_linear_svm_calibrated"
    assert result["model_version"].startswith("sha256:")
    assert result["dataset_label"] in {"CG", "OR"}
    assert abs(result["computer_generated_probability"] + result["original_review_probability"] - 1) < 0.01
    assert result["authenticity"] in {"Likely Genuine", "Suspicious", "Likely Fake"}
    saved = db_session().query(ReviewLog).one()
    assert saved.model_version == result["model_version"]


def test_review_input_validation(client):
    http, _ = client
    assert http.post("/detect-review", json={"review": "   "}).status_code == 422
    assert http.post("/detect-review", json={"review": "x" * 10001}).status_code == 422


def test_model_unavailable_response_is_safe(client, monkeypatch):
    http, _ = client
    monkeypatch.setattr(main, "predict_review", lambda _text: (_ for _ in ()).throw(RuntimeError("private model path")))
    response = http.post("/detect-review", json={"review": "A review"})
    assert response.status_code == 503
    assert "private model path" not in response.text


def test_exact_normalized_duplicate_is_explained_separately(client):
    http, _ = client
    first = http.post("/detect-review", json={"review": "A useful review text"})
    repeated = http.post("/detect-review", json={"review": "  a useful   REVIEW text  "})
    assert first.json()["duplicate_similarity"] == 0.0
    assert repeated.json()["duplicate_similarity"] == 1.0
    assert any("exact match" in note for note in repeated.json()["explanations"])


def test_vite_development_origin_is_allowed(client):
    http, _ = client
    response = http.options("/detect-review", headers={
        "Origin": "http://localhost:8080", "Access-Control-Request-Method": "POST",
        "Access-Control-Request-Headers": "authorization",
    })
    assert response.status_code == 200
    assert response.headers["access-control-allow-origin"] == "http://localhost:8080"


def test_health_reports_configured_classifier_availability(client, monkeypatch):
    http, _ = client
    monkeypatch.setenv("REVIEWRISK_CLASSIFIER", "tfidf_linear_svm_calibrated")
    health = http.get("/health").json()
    assert health["classifier"] == "tfidf_linear_svm_calibrated"
    assert health["classifier_available"] is True
    assert health["distilbert_weights_present"] is True


def test_admin_routes_require_a_valid_bearer_token(client):
    http, _ = client
    unauthorized = http.get("/review-logs", headers={"Authorization": ""})
    assert unauthorized.status_code == 401
    invalid_login = http.post("/admin/login", json={"username": "test-admin", "password": "wrong"})
    assert invalid_login.status_code == 401


def test_admin_logout_revokes_token_and_protected_access(client):
    http, _ = client
    token = http.headers["Authorization"].split(" ", 1)[1]
    assert http.get("/review-logs").status_code == 200
    assert http.post("/admin/logout").status_code == 200
    assert http.post("/admin/logout").status_code == 401
    assert http.get("/review-logs").status_code == 401
    assert token not in main._admin_tokens


def test_expired_admin_token_is_rejected(client, monkeypatch):
    http, _ = client
    token = http.headers["Authorization"].split(" ", 1)[1]
    main._admin_tokens[token] = 0
    assert http.get("/review-logs").status_code == 401


def test_admin_login_rate_limit(client):
    http, _ = client
    http.headers.pop("Authorization", None)
    for _ in range(main.LOGIN_MAX_ATTEMPTS):
        response = http.post("/admin/login", json={"username": "test-admin", "password": "wrong"})
        assert response.status_code == 401
    limited = http.post("/admin/login", json={"username": "test-admin", "password": "wrong"})
    assert limited.status_code == 429
    assert limited.headers.get("Retry-After")


def test_csv_validation_and_batch_report(client):
    http, db_session = client
    good = b"text,category\n\"A wonderful product\",Books\n"
    response = http.post("/analyze-csv", files={"file": ("reviews.csv", good, "text/csv")})
    assert response.status_code == 200
    body = response.json()
    assert body["total_reviews"] == 1
    assert body["authenticity_counts"]["Likely Fake"] == 1
    assert body["batch_id"]
    saved = db_session().query(ReviewLog).one()
    assert saved.batch_id == body["batch_id"]
    assert saved.model_version == body["results"][0]["model_version"]
    batches = http.get("/batch-history").json()
    assert batches[0]["batch_id"] == body["batch_id"]
    assert batches[0]["total_reviews"] == 1
    assert batches[0]["model_version"] == saved.model_version
    assert http.post("/analyze-csv", files={"file": ("reviews.txt", good)}).status_code == 400
    assert http.post("/analyze-csv", files={"file": ("empty.csv", b"")}).status_code == 400
    assert http.post("/analyze-csv", files={"file": ("empty.csv", b"text\n")}).status_code == 422
    assert http.post("/analyze-csv", files={"file": ("wrong.csv", b"review\nhello\n")}).status_code == 422
    assert http.post("/analyze-csv", files={"file": ("blank.csv", b"text\n\n")}).status_code == 422


def test_actual_svm_csv_batch_end_to_end(client, monkeypatch):
    http, db_session = client
    from ml.predict import predict_review
    monkeypatch.setenv("REVIEWRISK_CLASSIFIER", "tfidf_linear_svm_calibrated")
    monkeypatch.setattr(main, "predict_review", predict_review)
    csv_data = b"text,category\n\"The charger works with my laptop.\",Electronics\n\"The book arrived in good shape.\",Books\n"
    response = http.post("/analyze-csv", files={"file": ("batch.csv", csv_data, "text/csv")})
    assert response.status_code == 200
    body = response.json()
    assert body["total_reviews"] == 2
    assert all(row["classifier"] == "tfidf_linear_svm_calibrated" for row in body["results"])
    assert all(row["model_version"].startswith("sha256:") for row in body["results"])
    assert all(row["batch_id"] == body["batch_id"] for row in body["results"])
    saved_rows = db_session().query(ReviewLog).all()
    assert len(saved_rows) == 2
    assert all(row.model_version.startswith("sha256:") for row in saved_rows)


def test_review_history_pagination(client):
    http, _ = client
    for n in range(3):
        http.post("/detect-review", json={"review": f"review number {n}"})
    first = http.get("/review-logs?limit=2&offset=0")
    second = http.get("/review-logs?limit=2&offset=2")
    assert len(first.json()) == 2
    assert len(second.json()) == 1
    assert first.json()[0]["created_at"]
    assert first.json()[0]["classifier"]


def test_review_history_server_side_search_and_date_filters(client):
    http, _ = client
    http.post("/detect-review", json={"review": "A searchable camera review", "category": "Electronics"})
    http.post("/detect-review", json={"review": "A searchable book review", "category": "Books"})
    found = http.get("/review-logs", params={"search": "camera", "category": "Electronics"})
    assert found.status_code == 200
    assert len(found.json()) == 1
    assert "camera" in found.json()[0]["review_text"]
    empty = http.get("/review-logs", params={"start_date": "2099-01-01"})
    assert empty.status_code == 200 and empty.json() == []
    invalid = http.get("/review-logs", params={"start_date": "2026-02-01", "end_date": "2026-01-01"})
    assert invalid.status_code == 422


def test_analytics_summary_reflects_full_stored_history(client):
    http, _ = client
    for n in range(2):
        http.post("/detect-review", json={"review": f"analysis {n}"})
    summary = http.get("/analytics/summary").json()
    assert summary["total"] == 2
    assert summary["computer_generated"] == 2
    assert sum(bucket["count"] for bucket in summary["risk_distribution"]) == 2
    assert len(summary["daily_trends"]) == 30
    assert sum(day["total"] for day in summary["daily_trends"]) == 2
    assert summary["average_risk_score"] == 82.0


def test_model_comparison_returns_saved_metrics_not_runtime_predictions(client):
    http, _ = client
    response = http.get("/model-comparison")
    assert response.status_code == 200
    body = response.json()
    assert body["label_mapping"] == {"CG": 0, "OR": 1}
    assert body["test_rows"] > 0
    assert {row["classifier"] for row in body["models"]} == {
        "tfidf_logistic_regression", "tfidf_linear_svm_calibrated",
        "random_forest_hashed_linguistic", "distilbert",
    }
    assert all("accuracy" in row["test_metrics"] for row in body["models"])
