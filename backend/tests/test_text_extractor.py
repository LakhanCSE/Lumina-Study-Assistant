import pytest

from app.services.text_extractor import ExtractionError, extract_text_from_bytes, make_preview


def test_extract_plain_text():
    content = b"Photosynthesis converts light energy into chemical energy inside chloroplasts."
    result = extract_text_from_bytes("notes.txt", content)
    assert result.source_type == "txt"
    assert result.word_count == 9
    assert "Photosynthesis" in result.text


def test_extract_markdown():
    content = b"# Biology\r\n\r\n\r\n\r\nMitochondria produce ATP through cellular respiration."
    result = extract_text_from_bytes("lecture.md", content)
    assert result.source_type == "md"
    assert "ATP" in result.text
    assert "\r\n" not in result.text


def test_reject_unsupported_extension():
    with pytest.raises(ExtractionError, match="Unsupported file type"):
        extract_text_from_bytes("malware.exe", b"binary data here")


def test_reject_empty_file():
    with pytest.raises(ExtractionError, match="empty"):
        extract_text_from_bytes("empty.txt", b"")


def test_reject_too_short_content():
    with pytest.raises(ExtractionError, match="readable text"):
        extract_text_from_bytes("tiny.txt", b"hi")


def test_make_preview_truncates():
    text = "word " * 100
    preview = make_preview(text, max_chars=50)
    assert len(preview) <= 50
    assert preview.endswith("…")
