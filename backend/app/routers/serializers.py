from datetime import datetime, timezone

from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.models import Deck, Flashcard, SourceDocument, Summary
from app.schemas import DeckOut, DocumentDetailOut, DocumentOut, FlashcardOut
from app.services.sm2 import is_mastered, preview_intervals
from app.services.text_extractor import make_preview


def ensure_utc(dt: datetime) -> datetime:
    if dt.tzinfo is None:
        return dt.replace(tzinfo=timezone.utc)
    return dt.astimezone(timezone.utc)


def serialize_deck(db: Session, deck: Deck) -> DeckOut:
    now = datetime.now(timezone.utc)
    doc_count = db.scalar(select(func.count(SourceDocument.id)).where(SourceDocument.deck_id == deck.id)) or 0
    sum_count = db.scalar(select(func.count(Summary.id)).where(Summary.deck_id == deck.id)) or 0

    cards = db.scalars(select(Flashcard).where(Flashcard.deck_id == deck.id)).all()
    card_count = len(cards)
    due_count = sum(1 for c in cards if ensure_utc(c.due_at) <= now)
    mastered_count = sum(1 for c in cards if is_mastered(c.repetitions, c.interval_days))
    mastery_percent = round((mastered_count / card_count) * 100) if card_count > 0 else 0

    return DeckOut(
        id=deck.id,
        title=deck.title,
        description=deck.description,
        subject=deck.subject,
        color=deck.color,
        created_at=ensure_utc(deck.created_at),
        updated_at=ensure_utc(deck.updated_at),
        document_count=doc_count,
        summary_count=sum_count,
        card_count=card_count,
        due_count=due_count,
        mastered_count=mastered_count,
        mastery_percent=mastery_percent,
    )


def serialize_document(doc: SourceDocument, include_text: bool = False) -> DocumentOut | DocumentDetailOut:
    base = {
        "id": doc.id,
        "deck_id": doc.deck_id,
        "title": doc.title,
        "source_type": doc.source_type,
        "original_filename": doc.original_filename,
        "file_size_bytes": doc.file_size_bytes,
        "word_count": doc.word_count,
        "page_count": doc.page_count,
        "preview_text": make_preview(doc.extracted_text),
        "created_at": ensure_utc(doc.created_at),
    }
    if include_text:
        return DocumentDetailOut(**base, extracted_text=doc.extracted_text)
    return DocumentOut(**base)


def serialize_flashcard(card: Flashcard, now: datetime | None = None) -> FlashcardOut:
    current = now or datetime.now(timezone.utc)
    due = ensure_utc(card.due_at)
    reviewed = ensure_utc(card.last_reviewed_at) if card.last_reviewed_at else None
    return FlashcardOut(
        id=card.id,
        deck_id=card.deck_id,
        document_id=card.document_id,
        front=card.front,
        back=card.back,
        hint=card.hint,
        difficulty=card.difficulty,
        tags=card.tags or [],
        repetitions=card.repetitions,
        interval_days=card.interval_days,
        ease_factor=round(card.ease_factor, 2),
        lapses=card.lapses,
        due_at=due,
        last_reviewed_at=reviewed,
        is_due=due <= current,
        is_mastered=is_mastered(card.repetitions, card.interval_days),
        next_intervals=preview_intervals(
            card.repetitions, card.interval_days, card.ease_factor, card.lapses, current
        ),
        created_at=ensure_utc(card.created_at),
        updated_at=ensure_utc(card.updated_at),
    )
