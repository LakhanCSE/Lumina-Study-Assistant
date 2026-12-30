from datetime import datetime
from typing import Literal

from pydantic import BaseModel, ConfigDict, Field


# ---------- AI Structured Output Schemas (passed to Gemini response_schema) ----------

class KeyConceptItem(BaseModel):
    term: str = Field(description="Name of the core concept, theorem, or principle.")
    explanation: str = Field(description="Clear, concise explanation (2-3 sentences) grounded strictly in the material.")
    importance: Literal["high", "medium", "low"] = Field(description="Relative exam or conceptual importance.")


class GlossaryItem(BaseModel):
    term: str = Field(description="Key vocabulary term or acronym.")
    definition: str = Field(description="Accurate, student-friendly definition.")


class GeneratedSummary(BaseModel):
    title: str = Field(description="Concise, descriptive study guide title.")
    tldr: str = Field(description="Tight 2-4 sentence executive overview capturing the main thesis and purpose.")
    key_concepts: list[KeyConceptItem] = Field(description="4 to 8 most important concepts from the material.")
    bullet_points: list[str] = Field(description="6 to 12 crisp, scannable study notes covering key facts and relationships.")
    glossary: list[GlossaryItem] = Field(description="4 to 10 essential terms and definitions.")
    exam_tips: list[str] = Field(description="3 to 6 actionable study tips, common pitfalls, or likely exam angles.")


class GeneratedFlashcardItem(BaseModel):
    front: str = Field(description="Clear, focused question or prompt testing one atomic concept.")
    back: str = Field(description="Accurate, concise answer (1-4 sentences) suitable for active recall.")
    hint: str = Field(default="", description="Short optional mnemonic or clue without giving away the answer.")
    difficulty: Literal["easy", "medium", "hard"] = Field(description="Estimated cognitive difficulty.")
    tags: list[str] = Field(default_factory=list, description="1 to 3 short topic tags (lowercase).")


class GeneratedFlashcardSet(BaseModel):
    cards: list[GeneratedFlashcardItem] = Field(description="High-quality atomic flashcards grounded in the source text.")


# ---------- Deck Schemas ----------

class DeckCreate(BaseModel):
    title: str = Field(min_length=1, max_length=160)
    description: str = Field(default="", max_length=1000)
    subject: str = Field(default="General", min_length=1, max_length=80)
    color: str = Field(default="#15803D", pattern=r"^#[0-9A-Fa-f]{6}$")


class DeckUpdate(BaseModel):
    title: str | None = Field(default=None, min_length=1, max_length=160)
    description: str | None = Field(default=None, max_length=1000)
    subject: str | None = Field(default=None, min_length=1, max_length=80)
    color: str | None = Field(default=None, pattern=r"^#[0-9A-Fa-f]{6}$")


class DeckOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    title: str
    description: str
    subject: str
    color: str
    created_at: datetime
    updated_at: datetime
    document_count: int = 0
    summary_count: int = 0
    card_count: int = 0
    due_count: int = 0
    mastered_count: int = 0
    mastery_percent: int = 0


# ---------- Document Schemas ----------

class PasteNoteCreate(BaseModel):
    title: str = Field(min_length=1, max_length=200)
    content: str = Field(min_length=20, max_length=500000)


class DocumentOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    deck_id: int
    title: str
    source_type: str
    original_filename: str | None
    file_size_bytes: int
    word_count: int
    page_count: int | None
    preview_text: str = ""
    created_at: datetime


class DocumentDetailOut(DocumentOut):
    extracted_text: str


# ---------- Summary Schemas ----------

class SummaryOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    deck_id: int
    document_id: int
    title: str
    tldr: str
    key_concepts: list[KeyConceptItem]
    bullet_points: list[str]
    glossary: list[GlossaryItem]
    exam_tips: list[str]
    model_name: str
    created_at: datetime


# ---------- Flashcard Schemas ----------

class FlashcardCreate(BaseModel):
    front: str = Field(min_length=1, max_length=2000)
    back: str = Field(min_length=1, max_length=4000)
    hint: str = Field(default="", max_length=500)
    difficulty: Literal["easy", "medium", "hard"] = "medium"
    tags: list[str] = Field(default_factory=list)
    document_id: int | None = None


class FlashcardUpdate(BaseModel):
    front: str | None = Field(default=None, min_length=1, max_length=2000)
    back: str | None = Field(default=None, min_length=1, max_length=4000)
    hint: str | None = Field(default=None, max_length=500)
    difficulty: Literal["easy", "medium", "hard"] | None = None
    tags: list[str] | None = None


class FlashcardOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    deck_id: int
    document_id: int | None
    front: str
    back: str
    hint: str
    difficulty: str
    tags: list[str]
    repetitions: int
    interval_days: int
    ease_factor: float
    lapses: int
    due_at: datetime
    last_reviewed_at: datetime | None
    is_due: bool = False
    is_mastered: bool = False
    next_intervals: dict[str, str] = Field(default_factory=dict)
    created_at: datetime
    updated_at: datetime


# ---------- Generation Request Schemas ----------

class GenerateSummaryRequest(BaseModel):
    depth: Literal["concise", "standard", "detailed"] = "standard"


class GenerateFlashcardsRequest(BaseModel):
    count: int = Field(default=10, ge=3, le=30)
    difficulty: Literal["mixed", "easy", "medium", "hard"] = "mixed"
    focus: str = Field(default="", max_length=300)


class GenerateBundleResponse(BaseModel):
    summary: SummaryOut
    flashcards: list[FlashcardOut]


# ---------- Review & Dashboard Schemas ----------

class ReviewSubmitRequest(BaseModel):
    rating: Literal[1, 2, 3, 4]


class ReviewSubmitResponse(BaseModel):
    flashcard: FlashcardOut
    rating: int
    display_interval: str
    remaining_due: int


class DailyActivityPoint(BaseModel):
    date: str
    label: str
    count: int


class DashboardStats(BaseModel):
    total_decks: int
    total_documents: int
    total_cards: int
    due_cards: int
    mastered_cards: int
    mastery_percent: int
    reviewed_today: int
    streak_days: int
    retention_rate: int
    activity_last_7_days: list[DailyActivityPoint]


class HealthStatus(BaseModel):
    status: str
    app_name: str
    gemini_configured: bool
    gemini_model: str
    max_upload_size_mb: int
    database_ready: bool
