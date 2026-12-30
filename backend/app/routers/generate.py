from datetime import datetime, timezone

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session

from app.database import get_db
from app.models import Flashcard, SourceDocument, Summary
from app.routers.serializers import serialize_flashcard
from app.schemas import (
    FlashcardOut,
    GenerateBundleResponse,
    GenerateFlashcardsRequest,
    GenerateSummaryRequest,
    SummaryOut,
)
from app.services.gemini_service import (
    AIServiceError,
    generate_flashcards,
    generate_summary,
    test_gemini_connection,
)

router = APIRouter(prefix="/api", tags=["generate"])


@router.post("/settings/test-ai")
def check_ai_connection():
    try:
        return test_gemini_connection()
    except AIServiceError as exc:
        raise HTTPException(status_code=exc.status_code, detail=exc.message) from exc


@router.post("/documents/{document_id}/generate-summary", response_model=SummaryOut, status_code=status.HTTP_201_CREATED)
def create_summary_for_document(
    document_id: int,
    payload: GenerateSummaryRequest = GenerateSummaryRequest(),
    db: Session = Depends(get_db),
):
    doc = db.get(SourceDocument, document_id)
    if not doc:
        raise HTTPException(status_code=404, detail="Document not found.")

    try:
        generated, model_name = generate_summary(
            source_title=doc.title,
            source_text=doc.extracted_text,
            depth=payload.depth,
        )
    except AIServiceError as exc:
        raise HTTPException(status_code=exc.status_code, detail=exc.message) from exc

    summary = Summary(
        deck_id=doc.deck_id,
        document_id=doc.id,
        title=generated.title[:200],
        tldr=generated.tldr,
        key_concepts=[item.model_dump() for item in generated.key_concepts],
        bullet_points=generated.bullet_points,
        glossary=[item.model_dump() for item in generated.glossary],
        exam_tips=generated.exam_tips,
        model_name=model_name,
    )
    db.add(summary)
    db.commit()
    db.refresh(summary)
    return summary


@router.post(
    "/documents/{document_id}/generate-flashcards",
    response_model=list[FlashcardOut],
    status_code=status.HTTP_201_CREATED,
)
def create_flashcards_for_document(
    document_id: int,
    payload: GenerateFlashcardsRequest = GenerateFlashcardsRequest(),
    db: Session = Depends(get_db),
):
    doc = db.get(SourceDocument, document_id)
    if not doc:
        raise HTTPException(status_code=404, detail="Document not found.")

    try:
        generated, _model_name = generate_flashcards(
            source_title=doc.title,
            source_text=doc.extracted_text,
            count=payload.count,
            difficulty=payload.difficulty,
            focus=payload.focus,
        )
    except AIServiceError as exc:
        raise HTTPException(status_code=exc.status_code, detail=exc.message) from exc

    now = datetime.now(timezone.utc)
    created: list[Flashcard] = []
    for item in generated.cards:
        card = Flashcard(
            deck_id=doc.deck_id,
            document_id=doc.id,
            front=item.front.strip(),
            back=item.back.strip(),
            hint=item.hint.strip(),
            difficulty=item.difficulty,
            tags=[t.strip().lower() for t in item.tags if t.strip()][:5],
            due_at=now,
        )
        db.add(card)
        created.append(card)

    db.commit()
    for card in created:
        db.refresh(card)
    return [serialize_flashcard(card, now) for card in created]


@router.post(
    "/documents/{document_id}/generate-bundle",
    response_model=GenerateBundleResponse,
    status_code=status.HTTP_201_CREATED,
)
def create_bundle_for_document(
    document_id: int,
    count: int = 10,
    depth: str = "standard",
    db: Session = Depends(get_db),
):
    doc = db.get(SourceDocument, document_id)
    if not doc:
        raise HTTPException(status_code=404, detail="Document not found.")

    try:
        gen_summary, model_name = generate_summary(doc.title, doc.extracted_text, depth=depth)
        gen_cards, _ = generate_flashcards(doc.title, doc.extracted_text, count=max(3, min(30, count)))
    except AIServiceError as exc:
        raise HTTPException(status_code=exc.status_code, detail=exc.message) from exc

    summary = Summary(
        deck_id=doc.deck_id,
        document_id=doc.id,
        title=gen_summary.title[:200],
        tldr=gen_summary.tldr,
        key_concepts=[item.model_dump() for item in gen_summary.key_concepts],
        bullet_points=gen_summary.bullet_points,
        glossary=[item.model_dump() for item in gen_summary.glossary],
        exam_tips=gen_summary.exam_tips,
        model_name=model_name,
    )
    db.add(summary)

    now = datetime.now(timezone.utc)
    cards: list[Flashcard] = []
    for item in gen_cards.cards:
        card = Flashcard(
            deck_id=doc.deck_id,
            document_id=doc.id,
            front=item.front.strip(),
            back=item.back.strip(),
            hint=item.hint.strip(),
            difficulty=item.difficulty,
            tags=[t.strip().lower() for t in item.tags if t.strip()][:5],
            due_at=now,
        )
        db.add(card)
        cards.append(card)

    db.commit()
    db.refresh(summary)
    for card in cards:
        db.refresh(card)

    return GenerateBundleResponse(
        summary=summary,
        flashcards=[serialize_flashcard(card, now) for card in cards],
    )
