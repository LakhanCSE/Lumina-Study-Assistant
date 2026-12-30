from pathlib import Path
from uuid import uuid4

from fastapi import APIRouter, Depends, File, Form, HTTPException, UploadFile, status
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.config import UPLOADS_DIR, get_settings
from app.database import get_db
from app.models import Deck, SourceDocument, Summary
from app.routers.serializers import serialize_document
from app.schemas import DocumentDetailOut, DocumentOut, PasteNoteCreate, SummaryOut
from app.services.text_extractor import ExtractionError, extract_text_from_bytes

router = APIRouter(prefix="/api", tags=["materials"])


@router.get("/decks/{deck_id}/documents", response_model=list[DocumentOut])
def list_deck_documents(deck_id: int, db: Session = Depends(get_db)):
    if not db.get(Deck, deck_id):
        raise HTTPException(status_code=404, detail="Deck not found.")
    docs = db.scalars(
        select(SourceDocument)
        .where(SourceDocument.deck_id == deck_id)
        .order_by(SourceDocument.created_at.desc(), SourceDocument.id.desc())
    ).all()
    return [serialize_document(doc) for doc in docs]


@router.post("/decks/{deck_id}/documents/upload", response_model=DocumentOut, status_code=status.HTTP_201_CREATED)
async def upload_document(
    deck_id: int,
    file: UploadFile = File(...),
    title: str | None = Form(default=None),
    db: Session = Depends(get_db),
):
    deck = db.get(Deck, deck_id)
    if not deck:
        raise HTTPException(status_code=404, detail="Deck not found.")

    settings = get_settings()
    raw_name = Path(file.filename or "document.txt").name
    data = await file.read()

    if len(data) > settings.max_upload_bytes:
        raise HTTPException(
            status_code=413,
            detail=f"File exceeds the {settings.max_upload_size_mb} MB upload limit.",
        )

    try:
        extracted = extract_text_from_bytes(raw_name, data)
    except ExtractionError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc

    # Save file under UUID filename to prevent collisions & path traversal
    ext = Path(raw_name).suffix.lower()
    stored_name = f"{uuid4().hex}{ext}"
    UPLOADS_DIR.mkdir(parents=True, exist_ok=True)
    target_path = (UPLOADS_DIR / stored_name).resolve()
    target_path.write_bytes(data)

    doc_title = (title or Path(raw_name).stem.replace("_", " ").replace("-", " ")).strip() or "Untitled Document"
    doc = SourceDocument(
        deck_id=deck.id,
        title=doc_title[:200],
        source_type=extracted.source_type,
        original_filename=raw_name[:255],
        stored_filename=stored_name,
        file_size_bytes=len(data),
        extracted_text=extracted.text,
        word_count=extracted.word_count,
        page_count=extracted.page_count,
    )
    db.add(doc)
    db.commit()
    db.refresh(doc)
    return serialize_document(doc)


@router.post("/decks/{deck_id}/documents/paste", response_model=DocumentOut, status_code=status.HTTP_201_CREATED)
def paste_notes(deck_id: int, payload: PasteNoteCreate, db: Session = Depends(get_db)):
    deck = db.get(Deck, deck_id)
    if not deck:
        raise HTTPException(status_code=404, detail="Deck not found.")

    cleaned = payload.content.strip()
    if len(cleaned) < 20:
        raise HTTPException(status_code=400, detail="Please provide at least 20 characters of study notes.")

    doc = SourceDocument(
        deck_id=deck.id,
        title=payload.title.strip(),
        source_type="paste",
        original_filename=None,
        stored_filename=None,
        file_size_bytes=len(cleaned.encode("utf-8")),
        extracted_text=cleaned,
        word_count=len(cleaned.split()),
        page_count=None,
    )
    db.add(doc)
    db.commit()
    db.refresh(doc)
    return serialize_document(doc)


@router.get("/documents/{document_id}", response_model=DocumentDetailOut)
def get_document(document_id: int, db: Session = Depends(get_db)):
    doc = db.get(SourceDocument, document_id)
    if not doc:
        raise HTTPException(status_code=404, detail="Document not found.")
    return serialize_document(doc, include_text=True)


@router.delete("/documents/{document_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_document(document_id: int, db: Session = Depends(get_db)):
    doc = db.get(SourceDocument, document_id)
    if not doc:
        raise HTTPException(status_code=404, detail="Document not found.")

    if doc.stored_filename:
        target = (UPLOADS_DIR / doc.stored_filename).resolve()
        if UPLOADS_DIR.resolve() in target.parents and target.exists():
            target.unlink(missing_ok=True)

    db.delete(doc)
    db.commit()


@router.get("/decks/{deck_id}/summaries", response_model=list[SummaryOut])
def list_deck_summaries(deck_id: int, db: Session = Depends(get_db)):
    if not db.get(Deck, deck_id):
        raise HTTPException(status_code=404, detail="Deck not found.")
    summaries = db.scalars(
        select(Summary)
        .where(Summary.deck_id == deck_id)
        .order_by(Summary.created_at.desc(), Summary.id.desc())
    ).all()
    return summaries


@router.delete("/summaries/{summary_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_summary(summary_id: int, db: Session = Depends(get_db)):
    summary = db.get(Summary, summary_id)
    if not summary:
        raise HTTPException(status_code=404, detail="Summary not found.")
    db.delete(summary)
    db.commit()
