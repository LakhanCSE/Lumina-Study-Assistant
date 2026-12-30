import csv
from datetime import datetime, timezone
from io import StringIO

from fastapi import APIRouter, Depends, HTTPException, Query, status
from fastapi.responses import StreamingResponse
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.database import get_db
from app.models import Deck, Flashcard, SourceDocument
from app.routers.serializers import serialize_flashcard
from app.schemas import FlashcardCreate, FlashcardOut, FlashcardUpdate

router = APIRouter(prefix="/api", tags=["flashcards"])


@router.get("/decks/{deck_id}/flashcards", response_model=list[FlashcardOut])
def list_deck_flashcards(
    deck_id: int,
    difficulty: str | None = Query(default=None),
    q: str | None = Query(default=None),
    db: Session = Depends(get_db),
):
    if not db.get(Deck, deck_id):
        raise HTTPException(status_code=404, detail="Deck not found.")

    stmt = (
        select(Flashcard)
        .where(Flashcard.deck_id == deck_id)
        .order_by(Flashcard.created_at.desc(), Flashcard.id.desc())
    )
    if difficulty in {"easy", "medium", "hard"}:
        stmt = stmt.where(Flashcard.difficulty == difficulty)

    cards = db.scalars(stmt).all()
    if q and q.strip():
        needle = q.strip().lower()
        cards = [
            c
            for c in cards
            if needle in c.front.lower()
            or needle in c.back.lower()
            or any(needle in t.lower() for t in (c.tags or []))
        ]

    now = datetime.now(timezone.utc)
    return [serialize_flashcard(c, now) for c in cards]


@router.post("/decks/{deck_id}/flashcards", response_model=FlashcardOut, status_code=status.HTTP_201_CREATED)
def create_flashcard(deck_id: int, payload: FlashcardCreate, db: Session = Depends(get_db)):
    if not db.get(Deck, deck_id):
        raise HTTPException(status_code=404, detail="Deck not found.")

    if payload.document_id is not None:
        doc = db.get(SourceDocument, payload.document_id)
        if not doc or doc.deck_id != deck_id:
            raise HTTPException(status_code=400, detail="Referenced document does not belong to this deck.")

    now = datetime.now(timezone.utc)
    card = Flashcard(
        deck_id=deck_id,
        document_id=payload.document_id,
        front=payload.front.strip(),
        back=payload.back.strip(),
        hint=payload.hint.strip(),
        difficulty=payload.difficulty,
        tags=[t.strip().lower() for t in payload.tags if t.strip()][:5],
        due_at=now,
    )
    db.add(card)
    db.commit()
    db.refresh(card)
    return serialize_flashcard(card, now)


@router.patch("/flashcards/{card_id}", response_model=FlashcardOut)
def update_flashcard(card_id: int, payload: FlashcardUpdate, db: Session = Depends(get_db)):
    card = db.get(Flashcard, card_id)
    if not card:
        raise HTTPException(status_code=404, detail="Flashcard not found.")

    if payload.front is not None:
        card.front = payload.front.strip()
    if payload.back is not None:
        card.back = payload.back.strip()
    if payload.hint is not None:
        card.hint = payload.hint.strip()
    if payload.difficulty is not None:
        card.difficulty = payload.difficulty
    if payload.tags is not None:
        card.tags = [t.strip().lower() for t in payload.tags if t.strip()][:5]

    db.commit()
    db.refresh(card)
    return serialize_flashcard(card)


@router.post("/flashcards/{card_id}/reset", response_model=FlashcardOut)
def reset_flashcard_progress(card_id: int, db: Session = Depends(get_db)):
    card = db.get(Flashcard, card_id)
    if not card:
        raise HTTPException(status_code=404, detail="Flashcard not found.")

    now = datetime.now(timezone.utc)
    card.repetitions = 0
    card.interval_days = 0
    card.ease_factor = 2.5
    card.lapses = 0
    card.due_at = now
    card.last_reviewed_at = None
    db.commit()
    db.refresh(card)
    return serialize_flashcard(card, now)


@router.delete("/flashcards/{card_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_flashcard(card_id: int, db: Session = Depends(get_db)):
    card = db.get(Flashcard, card_id)
    if not card:
        raise HTTPException(status_code=404, detail="Flashcard not found.")
    db.delete(card)
    db.commit()


@router.get("/decks/{deck_id}/export-csv")
def export_deck_csv(deck_id: int, db: Session = Depends(get_db)):
    deck = db.get(Deck, deck_id)
    if not deck:
        raise HTTPException(status_code=404, detail="Deck not found.")

    cards = db.scalars(
        select(Flashcard).where(Flashcard.deck_id == deck_id).order_by(Flashcard.id.asc())
    ).all()

    buf = StringIO()
    writer = csv.writer(buf)
    writer.writerow(["Front", "Back", "Hint", "Difficulty", "Tags"])
    for card in cards:
        writer.writerow([card.front, card.back, card.hint, card.difficulty, " ".join(card.tags or [])])

    safe_slug = "".join(ch if ch.isalnum() or ch in "-_" else "_" for ch in deck.title).strip("_") or "deck"
    buf.seek(0)
    return StreamingResponse(
        iter([buf.getvalue()]),
        media_type="text/csv; charset=utf-8",
        headers={"Content-Disposition": f'attachment; filename="{safe_slug}_flashcards.csv"'},
    )
