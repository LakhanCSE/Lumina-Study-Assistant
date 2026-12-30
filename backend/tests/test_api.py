from pathlib import Path
from unittest.mock import patch

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker

from app.database import Base, get_db
from app.main import app
from app.schemas import GeneratedFlashcardItem, GeneratedFlashcardSet, GeneratedSummary, GlossaryItem, KeyConceptItem


@pytest.fixture
def client(tmp_path: Path):
    db_file = tmp_path / "test_study.db"
    engine = create_engine(f"sqlite:///{db_file.as_posix()}", connect_args={"check_same_thread": False})
    TestingSessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)
    Base.metadata.create_all(bind=engine)

    def override_get_db():
        db = TestingSessionLocal()
        try:
            yield db
        finally:
            db.close()

    app.dependency_overrides[get_db] = override_get_db
    with TestClient(app) as test_client:
        yield test_client
    app.dependency_overrides.clear()
    engine.dispose()


def test_health_endpoint(client: TestClient):
    res = client.get("/api/health")
    assert res.status_code == 200
    data = res.json()
    assert data["status"] == "ok"
    assert data["database_ready"] is True


def test_full_deck_document_card_review_flow(client: TestClient):
    # Create deck
    deck_res = client.post(
        "/api/decks",
        json={"title": "Cell Biology", "subject": "Biology", "description": "Unit 1", "color": "#059669"},
    )
    assert deck_res.status_code == 201
    deck_id = deck_res.json()["id"]

    # Paste notes
    note_res = client.post(
        f"/api/decks/{deck_id}/documents/paste",
        json={
            "title": "Cellular Respiration Notes",
            "content": "Cellular respiration breaks down glucose in the presence of oxygen to generate ATP via glycolysis, Krebs cycle, and electron transport.",
        },
    )
    assert note_res.status_code == 201
    doc_id = note_res.json()["id"]

    # Upload txt document
    upload_res = client.post(
        f"/api/decks/{deck_id}/documents/upload",
        files={"file": ("mitosis.txt", b"Mitosis produces two genetically identical daughter cells through prophase, metaphase, anaphase, and telophase.", "text/plain")},
    )
    assert upload_res.status_code == 201
    assert upload_res.json()["source_type"] == "txt"

    # Mock AI summary & flashcard generation
    fake_summary = GeneratedSummary(
        title="Cellular Respiration Overview",
        tldr="Cells convert glucose into usable ATP across three linked stages.",
        key_concepts=[KeyConceptItem(term="Glycolysis", explanation="Splits glucose into pyruvate.", importance="high")],
        bullet_points=["Produces ATP efficiently with oxygen."],
        glossary=[GlossaryItem(term="ATP", definition="Adenosine triphosphate energy currency.")],
        exam_tips=["Know where each stage occurs in the cell."],
    )
    fake_cards = GeneratedFlashcardSet(
        cards=[
            GeneratedFlashcardItem(
                front="Where does glycolysis occur?",
                back="In the cytoplasm.",
                hint="Outside the mitochondria",
                difficulty="easy",
                tags=["respiration"],
            )
        ]
    )

    with (
        patch("app.routers.generate.generate_summary", return_value=(fake_summary, "gemini-3.5-flash-lite")),
        patch("app.routers.generate.generate_flashcards", return_value=(fake_cards, "gemini-3.5-flash-lite")),
    ):
        sum_res = client.post(f"/api/documents/{doc_id}/generate-summary", json={"depth": "standard"})
        assert sum_res.status_code == 201
        assert sum_res.json()["title"] == "Cellular Respiration Overview"

        card_gen_res = client.post(f"/api/documents/{doc_id}/generate-flashcards", json={"count": 5})
        assert card_gen_res.status_code == 201
        card_id = card_gen_res.json()[0]["id"]

    # Check due queue & submit Good review
    due_res = client.get(f"/api/review/due?deck_id={deck_id}")
    assert due_res.status_code == 200
    assert len(due_res.json()) == 1

    review_res = client.post(f"/api/review/{card_id}", json={"rating": 3})
    assert review_res.status_code == 200
    assert review_res.json()["display_interval"] == "1d"
    assert review_res.json()["remaining_due"] == 0

    # Export CSV
    csv_res = client.get(f"/api/decks/{deck_id}/export-csv")
    assert csv_res.status_code == 200
    assert "Where does glycolysis occur?" in csv_res.text

    # Dashboard stats
    stats_res = client.get("/api/dashboard/stats")
    assert stats_res.status_code == 200
    stats = stats_res.json()
    assert stats["total_decks"] == 1
    assert stats["reviewed_today"] == 1
    assert stats["streak_days"] == 1


def test_sample_deck_seed(client: TestClient):
    res = client.post("/api/decks/sample")
    assert res.status_code == 201
    deck = res.json()
    assert deck["card_count"] == 7
    assert deck["due_count"] == 5
    assert deck["mastered_count"] == 2
