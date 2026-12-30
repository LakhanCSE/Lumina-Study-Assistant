from dataclasses import dataclass
from io import BytesIO
from pathlib import Path

from docx import Document as DocxDocument
from pypdf import PdfReader

ALLOWED_EXTENSIONS = {".pdf", ".docx", ".txt", ".md"}


class ExtractionError(Exception):
    """Raised when uploaded file text extraction fails."""


@dataclass(frozen=True)
class ExtractedContent:
    text: str
    word_count: int
    page_count: int | None
    source_type: str


def _clean_text(raw: str) -> str:
    # Normalize line endings and collapse excessive blank lines
    normalized = raw.replace("\r\n", "\n").replace("\r", "\n")
    lines = [line.rstrip() for line in normalized.split("\n")]
    cleaned_lines: list[str] = []
    blank_run = 0
    for line in lines:
        if not line.strip():
            blank_run += 1
            if blank_run <= 2:
                cleaned_lines.append("")
        else:
            blank_run = 0
            cleaned_lines.append(line)
    return "\n".join(cleaned_lines).strip()


def extract_text_from_bytes(filename: str, data: bytes) -> ExtractedContent:
    ext = Path(filename).suffix.lower()
    if ext not in ALLOWED_EXTENSIONS:
        allowed = ", ".join(sorted(ALLOWED_EXTENSIONS))
        raise ExtractionError(f"Unsupported file type '{ext}'. Allowed formats: {allowed}.")

    if not data:
        raise ExtractionError("The uploaded file is empty.")

    if ext == ".pdf":
        text, page_count = _extract_pdf(data)
        source_type = "pdf"
    elif ext == ".docx":
        text, page_count = _extract_docx(data)
        source_type = "docx"
    elif ext == ".md":
        text = _extract_plain(data)
        page_count = None
        source_type = "md"
    else:
        text = _extract_plain(data)
        page_count = None
        source_type = "txt"

    cleaned = _clean_text(text)
    if len(cleaned) < 20:
        raise ExtractionError(
            "Could not extract enough readable text from this file. "
            "If it is a scanned PDF, please use a text-based PDF or paste the notes directly."
        )

    return ExtractedContent(
        text=cleaned,
        word_count=len(cleaned.split()),
        page_count=page_count,
        source_type=source_type,
    )


def _extract_pdf(data: bytes) -> tuple[str, int]:
    try:
        reader = PdfReader(BytesIO(data))
        if reader.is_encrypted:
            raise ExtractionError("Encrypted PDFs are not supported. Please unlock the PDF first.")
        pages: list[str] = []
        for idx, page in enumerate(reader.pages, start=1):
            page_text = (page.extract_text() or "").strip()
            if page_text:
                pages.append(f"[Page {idx}]\n{page_text}")
        return "\n\n".join(pages), len(reader.pages)
    except ExtractionError:
        raise
    except Exception as exc:
        raise ExtractionError(f"Failed to read PDF file: {exc}") from exc


def _extract_docx(data: bytes) -> tuple[str, int | None]:
    try:
        doc = DocxDocument(BytesIO(data))
        blocks: list[str] = []
        for para in doc.paragraphs:
            text = para.text.strip()
            if text:
                blocks.append(text)
        for table in doc.tables:
            for row in table.rows:
                cells = [cell.text.strip() for cell in row.cells if cell.text.strip()]
                if cells:
                    blocks.append(" | ".join(cells))
        return "\n\n".join(blocks), None
    except Exception as exc:
        raise ExtractionError(f"Failed to read DOCX file: {exc}") from exc


def _extract_plain(data: bytes) -> str:
    for encoding in ("utf-8-sig", "utf-8", "cp1252", "latin-1"):
        try:
            return data.decode(encoding)
        except UnicodeDecodeError:
            continue
    raise ExtractionError("Unable to decode text file encoding. Please save it as UTF-8.")


def make_preview(text: str, max_chars: int = 220) -> str:
    compact = " ".join(text.split())
    if len(compact) <= max_chars:
        return compact
    return compact[: max_chars - 1].rstrip() + "…"
