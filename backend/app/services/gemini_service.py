import json
from typing import Type, TypeVar

from google import genai
from google.genai import types
from pydantic import BaseModel

from app.config import get_settings
from app.schemas import GeneratedFlashcardSet, GeneratedSummary

T = TypeVar("T", bound=BaseModel)

# Keep input size bounded for predictable latency and cost
MAX_SOURCE_CHARS = 120_000


class AIServiceError(Exception):
    """Domain error with user-facing message for Gemini API failures."""

    def __init__(self, message: str, status_code: int = 502):
        super().__init__(message)
        self.message = message
        self.status_code = status_code


def _truncate_source(text: str) -> str:
    cleaned = text.strip()
    if len(cleaned) <= MAX_SOURCE_CHARS:
        return cleaned
    return cleaned[:MAX_SOURCE_CHARS] + "\n\n[...content truncated for length...]"


def _get_client() -> tuple[genai.Client, str]:
    settings = get_settings()
    if not settings.has_gemini_key:
        raise AIServiceError(
            "Gemini API key is not configured yet. Add GEMINI_API_KEY to backend/.env and restart the backend.",
            status_code=503,
        )
    client = genai.Client(api_key=settings.gemini_api_key.strip())
    return client, settings.gemini_model


def _call_structured(
    prompt: str,
    system_instruction: str,
    response_schema: Type[T],
    temperature: float = 0.2,
) -> tuple[T, str]:
    client, model = _get_client()
    try:
        response = client.models.generate_content(
            model=model,
            contents=prompt,
            config=types.GenerateContentConfig(
                system_instruction=system_instruction,
                response_mime_type="application/json",
                response_schema=response_schema,
                temperature=temperature,
            ),
        )
    except Exception as exc:
        msg = str(exc)
        if "API_KEY_INVALID" in msg or "401" in msg:
            raise AIServiceError(
                "Your Gemini API key was rejected. Double-check GEMINI_API_KEY in backend/.env.",
                status_code=401,
            ) from exc
        if "RESOURCE_EXHAUSTED" in msg or "429" in msg:
            raise AIServiceError(
                "Gemini rate limit reached. Please wait a moment and try again.",
                status_code=429,
            ) from exc
        raise AIServiceError(f"Gemini generation failed: {msg}", status_code=502) from exc

    raw_text = (response.text or "").strip()
    if not raw_text:
        raise AIServiceError("Gemini returned an empty response. Please try again.", status_code=502)

    try:
        parsed = response_schema.model_validate_json(raw_text)
    except Exception:
        try:
            data = json.loads(raw_text)
            parsed = response_schema.model_validate(data)
        except Exception as exc:
            raise AIServiceError(
                f"Gemini returned an unexpected format that failed validation: {exc}",
                status_code=502,
            ) from exc

    return parsed, model


def generate_summary(
    source_title: str,
    source_text: str,
    depth: str = "standard",
) -> tuple[GeneratedSummary, str]:
    depth_instructions = {
        "concise": "Keep it ultra-tight: 4 key concepts, 6 crisp bullet points, 4 glossary terms, and 3 exam tips.",
        "standard": "Provide a balanced study guide: 5-7 key concepts, 8-10 bullet points, 6-8 glossary terms, and 4 exam tips.",
        "detailed": "Be comprehensive and exam-ready: 7-8 rich key concepts, 10-12 detailed bullet points, 8-10 glossary terms, and 5-6 exam tips.",
    }
    style_note = depth_instructions.get(depth, depth_instructions["standard"])

    system_instruction = (
        "You are an expert academic tutor creating high-retention, accurate study guides. "
        "Base every claim strictly on the provided source material without fabricating facts. "
        "Write clearly, avoid fluff, and highlight relationships students are likely to be tested on."
    )

    prompt = (
        f"Create a structured study summary for the material titled: \"{source_title}\".\n"
        f"Depth preference: {depth}. {style_note}\n\n"
        "--- SOURCE MATERIAL ---\n"
        f"{_truncate_source(source_text)}\n"
        "--- END SOURCE MATERIAL ---"
    )

    return _call_structured(prompt, system_instruction, GeneratedSummary, temperature=0.2)


def generate_flashcards(
    source_title: str,
    source_text: str,
    count: int = 10,
    difficulty: str = "mixed",
    focus: str = "",
) -> tuple[GeneratedFlashcardSet, str]:
    difficulty_guide = {
        "mixed": "Mix foundational recall (~30% easy), conceptual understanding (~50% medium), and application/synthesis (~20% hard).",
        "easy": "Focus on foundational definitions, key terms, and core facts.",
        "medium": "Focus on conceptual understanding, causes/effects, and mechanisms.",
        "hard": "Focus on nuanced distinctions, edge cases, comparisons, and applied problem-solving.",
    }.get(difficulty, "Balance easy, medium, and hard cards.")

    focus_line = f"Extra focus topic requested by the student: {focus.strip()}\n" if focus.strip() else ""

    system_instruction = (
        "You are a spaced-repetition specialist following best practices for atomic flashcards (SuperMemo 20 rules). "
        "Every card must test ONE clear idea, have a sharp unambiguous question on the front, and a concise accurate answer on the back. "
        "Never write vague questions like 'Explain everything about X'. Ground every card strictly in the source material."
    )

    prompt = (
        f"Generate exactly {count} high-quality flashcards from the material titled: \"{source_title}\".\n"
        f"Difficulty guideline: {difficulty_guide}\n"
        f"{focus_line}\n"
        "--- SOURCE MATERIAL ---\n"
        f"{_truncate_source(source_text)}\n"
        "--- END SOURCE MATERIAL ---"
    )

    return _call_structured(prompt, system_instruction, GeneratedFlashcardSet, temperature=0.35)


def test_gemini_connection() -> dict:
    """Verify the configured API key works with a minimal ping request."""
    client, model = _get_client()
    try:
        response = client.models.generate_content(
            model=model,
            contents="Reply with the single word: OK",
            config=types.GenerateContentConfig(temperature=0.0),
        )
        reply = (response.text or "").strip()
        return {"ok": True, "model": model, "reply": reply[:40]}
    except Exception as exc:
        raise AIServiceError(f"Connection test failed: {exc}", status_code=502) from exc
