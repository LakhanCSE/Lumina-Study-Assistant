from collections import Counter
from datetime import datetime, timedelta, timezone

from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.database import get_db
from app.models import Deck, Flashcard, ReviewLog, SourceDocument
from app.routers.serializers import ensure_utc, serialize_flashcard
from app.schemas import (
    DailyActivityPoint,
    DashboardStats,
    FlashcardOut,
    ReviewSubmitRequest,
    ReviewSubmitResponse,
)
from app.services.sm2 import calculate_sm2, is_mastered

router = APIRouter(prefix="/api", tags=["review"])


@router.get("/review/due", response_model=list[FlashcardOut])
def get_due_flashcards(
    deck_id: int | None = Query(default=None),
    limit: int = Query(default=50, ge=1, le=200),
    cram: bool = Query(default=False),
    db: Session = Depends(get_db),
):
    now = datetime.now(timezone.utc)
    stmt = select(Flashcard)
    if deck_id is not None:
        if not db.get(Deck, deck_id):
            raise HTTPException(status_code=404, detail="Deck not found.")
        stmt = stmt.where(Flashcard.deck_id == deck_id)

    cards = db.scalars(stmt.order_by(Flashcard.due_at.asc(), Flashcard.id.asc())).all()
    if not cram:
        cards = [c for c in cards if ensure_utc(c.due_at) <= now]

    return [serialize_flashcard(card, now) for card in cards[:limit]]


@router.post("/review/{card_id}", response_model=ReviewSubmitResponse)
def submit_review(card_id: int, payload: ReviewSubmitRequest, db: Session = Depends(get_db)):
    card = db.get(Flashcard, card_id)
    if not card:
        raise HTTPException(status_code=404, detail="Flashcard not found.")

    now = datetime.now(timezone.utc)
    interval_before = card.interval_days
    ease_before = card.ease_factor

    result = calculate_sm2(
        rating=payload.rating,
        repetitions=card.repetitions,
        interval_days=card.interval_days,
        ease_factor=card.ease_factor,
        lapses=card.lapses,
        now=now,
    )

    card.repetitions = result.repetitions
    card.interval_days = result.interval_days
    card.ease_factor = result.ease_factor
    card.lapses = result.lapses
    card.due_at = result.due_at
    card.last_reviewed_at = now

    log = ReviewLog(
        flashcard_id=card.id,
        deck_id=card.deck_id,
        rating=payload.rating,
        interval_before=interval_before,
        interval_after=result.interval_days,
        ease_before=ease_before,
        ease_after=result.ease_factor,
        reviewed_at=now,
    )
    db.add(log)
    db.commit()
    db.refresh(card)

    deck_cards = db.scalars(select(Flashcard).where(Flashcard.deck_id == card.deck_id)).all()
    remaining_due = sum(1 for c in deck_cards if ensure_utc(c.due_at) <= now)

    return ReviewSubmitResponse(
        flashcard=serialize_flashcard(card, now),
        rating=payload.rating,
        display_interval=result.display_interval,
        remaining_due=remaining_due,
    )


@router.get("/dashboard/stats", response_model=DashboardStats)
def get_dashboard_stats(db: Session = Depends(get_db)):
    now = datetime.now(timezone.utc)
    today = now.date()

    total_decks = db.scalar(select(func.count(Deck.id))) or 0
    total_documents = db.scalar(select(func.count(SourceDocument.id))) or 0

    cards = db.scalars(select(Flashcard)).all()
    total_cards = len(cards)
    due_cards = sum(1 for c in cards if ensure_utc(c.due_at) <= now)
    mastered_cards = sum(1 for c in cards if is_mastered(c.repetitions, c.interval_days))
    mastery_percent = round((mastered_cards / total_cards) * 100) if total_cards > 0 else 0

    logs = db.scalars(select(ReviewLog).order_by(ReviewLog.reviewed_at.desc())).all()
    day_counts: Counter = Counter()
    successful_reviews = 0
    for log in logs:
        log_date = ensure_utc(log.reviewed_at).date()
        day_counts[log_date] += 1
        if log.rating >= 2:
            successful_reviews += 1

    reviewed_today = day_counts.get(today, 0)
    retention_rate = round((successful_reviews / len(logs)) * 100) if logs else 100

    # Calculate consecutive active study streak ending today (or yesterday if not studied yet today)
    streak_days = 0
    cursor_date = today if day_counts.get(today, 0) > 0 else today - timedelta(days=1)
    while day_counts.get(cursor_date, 0) > 0:
        streak_days += 1
        cursor_date -= timedelta(days=1)

    activity_last_7_days: list[DailyActivityPoint] = []
    for offset in range(6, -1, -1):
        d = today - timedelta(days=offset)
        activity_last_7_days.append(
            DailyActivityPoint(
                date=d.isoformat(),
                label=d.strftime("%a"),
                count=day_counts.get(d, 0),
            )
        )

    return DashboardStats(
        total_decks=total_decks,
        total_documents=total_documents,
        total_cards=total_cards,
        due_cards=due_cards,
        mastered_cards=mastered_cards,
        mastery_percent=mastery_percent,
        reviewed_today=reviewed_today,
        streak_days=streak_days,
        retention_rate=retention_rate,
        activity_last_7_days=activity_last_7_days,
    )
