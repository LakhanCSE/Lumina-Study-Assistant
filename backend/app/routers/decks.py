from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.config import UPLOADS_DIR
from app.database import get_db
from app.models import Deck
from app.routers.serializers import serialize_deck
from app.schemas import DeckCreate, DeckOut, DeckUpdate
from app.services.sample_data import seed_sample_deck

router = APIRouter(prefix="/api/decks", tags=["decks"])


@router.get("", response_model=list[DeckOut])
def list_decks(db: Session = Depends(get_db)):
    decks = db.scalars(select(Deck).order_by(Deck.updated_at.desc(), Deck.id.desc())).all()
    return [serialize_deck(db, deck) for deck in decks]


@router.post("", response_model=DeckOut, status_code=status.HTTP_201_CREATED)
def create_deck(payload: DeckCreate, db: Session = Depends(get_db)):
    deck = Deck(
        title=payload.title.strip(),
        description=payload.description.strip(),
        subject=payload.subject.strip() or "General",
        color=payload.color,
    )
    db.add(deck)
    db.commit()
    db.refresh(deck)
    return serialize_deck(db, deck)


@router.post("/sample", response_model=DeckOut, status_code=status.HTTP_201_CREATED)
def create_sample_deck(db: Session = Depends(get_db)):
    deck = seed_sample_deck(db)
    return serialize_deck(db, deck)


@router.get("/{deck_id}", response_model=DeckOut)
def get_deck(deck_id: int, db: Session = Depends(get_db)):
    deck = db.get(Deck, deck_id)
    if not deck:
        raise HTTPException(status_code=404, detail="Deck not found.")
    return serialize_deck(db, deck)


@router.patch("/{deck_id}", response_model=DeckOut)
def update_deck(deck_id: int, payload: DeckUpdate, db: Session = Depends(get_db)):
    deck = db.get(Deck, deck_id)
    if not deck:
        raise HTTPException(status_code=404, detail="Deck not found.")

    if payload.title is not None:
        deck.title = payload.title.strip()
    if payload.description is not None:
        deck.description = payload.description.strip()
    if payload.subject is not None:
        deck.subject = payload.subject.strip() or "General"
    if payload.color is not None:
        deck.color = payload.color

    db.commit()
    db.refresh(deck)
    return serialize_deck(db, deck)


@router.delete("/{deck_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_deck(deck_id: int, db: Session = Depends(get_db)):
    deck = db.get(Deck, deck_id)
    if not deck:
        raise HTTPException(status_code=404, detail="Deck not found.")

    # Clean up stored upload files safely before deleting DB records
    for doc in deck.documents:
        if doc.stored_filename:
            target = (UPLOADS_DIR / doc.stored_filename).resolve()
            if UPLOADS_DIR.resolve() in target.parents and target.exists():
                target.unlink(missing_ok=True)

    db.delete(deck)
    db.commit()
