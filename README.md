# Lumina Study — AI Study Assistant

A local-first AI Study Assistant built with **React (Vite + TypeScript + Tailwind CSS)**, **FastAPI**, **SQLite**, the **SM-2 spaced repetition algorithm**, and **Google Gemini AI**.

Upload PDFs, DOCX files, TXT/Markdown notes, or paste lecture outlines to automatically generate **structured study summaries** (TL;DR, core concepts, bullet notes, glossary, exam tips) and **atomic flashcards** scheduled with real spaced repetition.

---

## Features

- **Study Decks & Local-First Storage**: Organize materials, summaries, and cards into color-coded decks stored privately in SQLite (`backend/data/study_assistant.db`).
- **Multi-Format Ingestion**: Drag-and-drop **PDF**, **DOCX**, **TXT**, **Markdown**, or paste notes directly (with validation & word/page counts).
- **AI Summaries (Google Gemini)**: Generates structured study guides using strict Pydantic JSON schemas (`google-genai` SDK) with selectable depth (`concise`, `standard`, `detailed`).
- **AI Flashcard Generation**: Creates crisp, single-concept active-recall cards with optional hints, difficulty tags, and topic tags.
- **SM-2 Spaced Repetition**: Real SM-2 scheduling with `Again (10m)`, `Hard`, `Good`, and `Easy` ratings, ease factor updates, lapse tracking, live interval previews, and a re-queue loop for missed cards.
- **Distraction-Free Study Mode**: 3D flip animation, keyboard shortcuts (`Space`, `H`, `1–4`, `Esc`), cram mode, and session recap stats.
- **Dashboard Analytics**: Due counter, mastery progress, daily review streak, retention rate, and 7-day activity chart.
- **Sample Deck**: One-click pre-built *Neuroscience of Memory* deck so you can try everything before adding an API key.
- **Anki-Ready Export & Dark Mode**: Export any deck to CSV and toggle between warm light and crisp dark themes.

---

## Project Structure

```text
d:\AI Study Assistant\
├── backend/
│   ├── app/
│   │   ├── main.py              # FastAPI app, CORS, lifespan DB init
│   │   ├── config.py            # Environment config & paths
│   │   ├── database.py          # SQLite engine (WAL + FK enforcement)
│   │   ├── models.py            # SQLAlchemy ORM models
│   │   ├── schemas.py           # Pydantic API + Gemini structured output schemas
│   │   ├── routers/             # decks, materials, generate, flashcards, review
│   │   └── services/            # sm2.py, text_extractor.py, gemini_service.py, sample_data.py
│   ├── tests/                   # pytest unit & API integration tests
│   ├── requirements.txt
│   └── .env.example
├── frontend/
│   ├── src/
│   │   ├── api/client.ts        # Typed API wrapper
│   │   ├── components/          # Layout, Modals, SummaryView, Toast, ConfirmDialog
│   │   ├── pages/               # Dashboard, DeckDetail, StudySession, Settings
│   │   └── types/index.ts
│   └── package.json
└── start.ps1                    # One-click PowerShell launcher
```

---

## Quick Start

### 1. Add your Gemini API Key (optional to explore, required for AI generation)
1. Get a free key at [Google AI Studio](https://aistudio.google.com/apikey).
2. Copy `backend/.env.example` to `backend/.env`:
   ```powershell
   Copy-Item backend\.env.example backend\.env
   ```
3. Set `GEMINI_API_KEY=your_key_here` in `backend/.env`.

### 2. Launch the App (One Command)
```powershell
.\start.ps1
```
- **Web App:** http://localhost:5173
- **Interactive API Docs:** http://127.0.0.1:8000/docs

### Or Run Manually in Two Terminals
**Terminal 1 — Backend:**
```powershell
cd backend
.\.venv\Scripts\python.exe -m uvicorn app.main:app --reload --port 8000
```

**Terminal 2 — Frontend:**
```powershell
cd frontend
npm run dev
```

---

## Running Tests

**Backend (pytest):**
```powershell
cd backend
.\.venv\Scripts\pytest.exe -v
```

**Frontend (TypeScript check + production build):**
```powershell
cd frontend
npm run build
```

---

## Keyboard Shortcuts (Study Mode)

| Key | Action |
|---|---|
| `Space` | Flip card |
| `H` | Reveal hint (if available) |
| `1` | Again (re-queue in 10m) |
| `2` | Hard |
| `3` | Good |
| `4` | Easy |
| `Esc` | Exit study session |
