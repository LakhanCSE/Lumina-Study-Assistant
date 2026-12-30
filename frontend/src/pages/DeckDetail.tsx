import { useCallback, useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import {
  ArrowLeft,
  BookOpen,
  Brain,
  Download,
  FileText,
  Layers,
  Loader2,
  Pencil,
  Plus,
  RotateCcw,
  Search,
  Sparkles,
  Trash2,
  Upload,
} from "lucide-react";
import { api } from "../api/client";
import type { Deck, Difficulty, Flashcard, StudyDocument, Summary } from "../types";
import { ConfirmDialog } from "../components/ConfirmDialog";
import { DeckModal } from "../components/DeckModal";
import { FlashcardModal } from "../components/FlashcardModal";
import { SummaryView } from "../components/SummaryView";
import { useToast } from "../components/Toast";
import { UploadModal } from "../components/UploadModal";

interface DeckDetailProps {
  geminiConfigured: boolean;
  onRefreshGlobal: () => Promise<void>;
}

const DIFF_BADGE = {
  easy: "bg-emerald-100/80 text-emerald-800 dark:bg-emerald-500/20 dark:text-emerald-300",
  medium: "bg-amber-100/80 text-amber-800 dark:bg-amber-500/20 dark:text-amber-300",
  hard: "bg-rose-100/80 text-rose-800 dark:bg-rose-500/20 dark:text-rose-300",
};

const SOURCE_STYLE: Record<string, string> = {
  pdf: "bg-rose-100 text-rose-700 dark:bg-rose-500/20 dark:text-rose-300",
  docx: "bg-sky-100 text-sky-700 dark:bg-sky-500/20 dark:text-sky-300",
  md: "bg-green-100 text-green-700 dark:bg-green-500/20 dark:text-green-300",
  txt: "bg-slate-200/80 text-slate-700 dark:bg-white/10 dark:text-slate-300",
  paste: "bg-amber-100 text-amber-800 dark:bg-amber-500/20 dark:text-amber-300",
};

export function DeckDetail({ geminiConfigured, onRefreshGlobal }: DeckDetailProps) {
  const { id } = useParams();
  const deckId = Number(id);
  const navigate = useNavigate();
  const { notify } = useToast();

  const [deck, setDeck] = useState<Deck | null>(null);
  const [documents, setDocuments] = useState<StudyDocument[]>([]);
  const [summaries, setSummaries] = useState<Summary[]>([]);
  const [cards, setCards] = useState<Flashcard[]>([]);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState<"materials" | "summaries" | "flashcards">("materials");

  // Search / filter
  const [cardSearch, setCardSearch] = useState("");
  const [cardDiffFilter, setCardDiffFilter] = useState<string>("");

  // Generation controls
  const [generatingDocId, setGeneratingDocId] = useState<number | null>(null);
  const [generatingType, setGeneratingType] = useState<"summary" | "cards" | null>(null);
  const [cardCount, setCardCount] = useState(10);
  const [summaryDepth, setSummaryDepth] = useState<"concise" | "standard" | "detailed">("standard");

  // Modals
  const [uploadOpen, setUploadOpen] = useState(false);
  const [editDeckOpen, setEditDeckOpen] = useState(false);
  const [cardModalOpen, setCardModalOpen] = useState(false);
  const [editingCard, setEditingCard] = useState<Flashcard | null>(null);
  const [confirmState, setConfirmState] = useState<{
    title: string;
    description: string;
    onConfirm: () => Promise<void>;
  } | null>(null);

  const loadAll = useCallback(async () => {
    if (!Number.isFinite(deckId)) return;
    try {
      const [d, docs, sums, fc] = await Promise.all([
        api.getDeck(deckId),
        api.listDocuments(deckId),
        api.listSummaries(deckId),
        api.listFlashcards(deckId, {
          difficulty: cardDiffFilter || undefined,
          q: cardSearch.trim() || undefined,
        }),
      ]);
      setDeck(d);
      setDocuments(docs);
      setSummaries(sums);
      setCards(fc);
    } catch (err) {
      notify(err instanceof Error ? err.message : "Failed to load deck.", "error");
      navigate("/");
    } finally {
      setLoading(false);
    }
  }, [deckId, cardDiffFilter, cardSearch, navigate, notify]);

  useEffect(() => {
    void loadAll();
  }, [loadAll]);

  async function refreshAll() {
    await Promise.all([loadAll(), onRefreshGlobal()]);
  }

  async function handleGenerateSummary(doc: StudyDocument) {
    setGeneratingDocId(doc.id);
    setGeneratingType("summary");
    try {
      await api.generateSummary(doc.id, summaryDepth);
      await refreshAll();
      setActiveTab("summaries");
      notify(`Summary generated for "${doc.title}"!`, "success");
    } catch (err) {
      notify(err instanceof Error ? err.message : "Summary generation failed.", "error");
    } finally {
      setGeneratingDocId(null);
      setGeneratingType(null);
    }
  }

  async function handleGenerateCards(doc: StudyDocument) {
    setGeneratingDocId(doc.id);
    setGeneratingType("cards");
    try {
      const created = await api.generateFlashcards(doc.id, { count: cardCount, difficulty: "mixed" });
      await refreshAll();
      setActiveTab("flashcards");
      notify(`Generated ${created.length} flashcards from "${doc.title}"!`, "success");
    } catch (err) {
      notify(err instanceof Error ? err.message : "Flashcard generation failed.", "error");
    } finally {
      setGeneratingDocId(null);
      setGeneratingType(null);
    }
  }

  async function handleSaveCard(payload: {
    front: string;
    back: string;
    hint: string;
    difficulty: Difficulty;
    tags: string[];
  }) {
    try {
      if (editingCard) {
        await api.updateFlashcard(editingCard.id, payload);
        notify("Flashcard updated.", "success");
      } else {
        await api.createFlashcard(deckId, payload);
        notify("Flashcard added.", "success");
      }
      setEditingCard(null);
      await refreshAll();
    } catch (err) {
      notify(err instanceof Error ? err.message : "Failed to save flashcard.", "error");
    }
  }

  async function handleResetCard(card: Flashcard) {
    try {
      await api.resetFlashcard(card.id);
      await refreshAll();
      notify("Card review progress reset.", "info");
    } catch (err) {
      notify(err instanceof Error ? err.message : "Failed to reset card.", "error");
    }
  }

  if (loading || !deck) {
    return (
      <div className="py-24 flex items-center justify-center text-emerald-500">
        <Loader2 className="w-7 h-7 animate-spin" />
      </div>
    );
  }

  return (
    <div className="space-y-6 animate-fade-up">
      {/* Breadcrumb */}
      <Link
        to="/"
        className="inline-flex items-center gap-1.5 text-sm font-semibold text-slate-500 hover:text-emerald-600 dark:hover:text-emerald-400 transition"
      >
        <ArrowLeft className="w-4 h-4" />
        Back to Dashboard
      </Link>

      {/* Deck Banner */}
      <section className="relative overflow-hidden surface-card rounded-3xl p-6 sm:p-8">
        <div
          className="pointer-events-none absolute -top-20 -right-16 w-72 h-72 rounded-full blur-3xl opacity-20 dark:opacity-25"
          style={{ backgroundColor: deck.color }}
        />
        <div
          className="absolute left-0 top-0 bottom-0 w-1.5"
          style={{ backgroundImage: `linear-gradient(180deg, ${deck.color}, ${deck.color}66)` }}
        />

        <div className="relative flex flex-col lg:flex-row lg:items-end justify-between gap-6">
          <div className="space-y-2 max-w-2xl">
            <span
              className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider px-2.5 py-1 rounded-full"
              style={{ backgroundColor: `${deck.color}1c`, color: deck.color }}
            >
              <span className="w-1.5 h-1.5 rounded-full" style={{ backgroundColor: deck.color }} />
              {deck.subject}
            </span>
            <h1 className="text-3xl sm:text-4xl font-extrabold tracking-tight text-slate-900 dark:text-white">
              {deck.title}
            </h1>
            {deck.description && (
              <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                {deck.description}
              </p>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            <button
              onClick={() => setEditDeckOpen(true)}
              className="p-2.5 rounded-xl border border-slate-200 dark:border-white/10 bg-white/80 dark:bg-white/[0.06] text-slate-600 dark:text-slate-300 hover:border-emerald-400 transition"
              title="Edit deck"
            >
              <Pencil className="w-4 h-4" />
            </button>
            <button
              onClick={() => setUploadOpen(true)}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm font-semibold border border-slate-200 dark:border-white/10 bg-white/80 dark:bg-white/[0.06] text-slate-900 dark:text-white hover:border-emerald-400 transition"
            >
              <Upload className="w-4 h-4 text-emerald-500" />
              Add Material
            </button>
            {deck.card_count > 0 && (
              <Link
                to={deck.due_count > 0 ? `/study/${deck.id}` : `/study/${deck.id}?cram=true`}
                className="btn-primary px-5 py-2.5 rounded-xl text-sm"
              >
                <Brain className="w-4 h-4" />
                {deck.due_count > 0 ? `Study ${deck.due_count} Due` : "Practice All Cards"}
              </Link>
            )}
          </div>
        </div>

        {/* Mini Metrics Strip */}
        <div className="relative mt-6 pt-5 border-t border-slate-200/70 dark:border-white/[0.07] grid grid-cols-2 sm:grid-cols-4 gap-4">
          {[
            { label: "Sources", value: deck.document_count, color: "text-slate-900 dark:text-white" },
            { label: "Summaries", value: deck.summary_count, color: "text-emerald-600 dark:text-emerald-400" },
            { label: "Flashcards", value: deck.card_count, color: "text-green-600 dark:text-green-400" },
            { label: "Mastery", value: `${deck.mastery_percent}%`, color: "text-emerald-600 dark:text-emerald-400" },
          ].map((stat) => (
            <div key={stat.label} className="flex flex-col">
              <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                {stat.label}
              </span>
              <span className={`text-2xl font-extrabold font-display tabular-nums ${stat.color}`}>
                {stat.value}
              </span>
            </div>
          ))}
        </div>
      </section>

      {/* Gemini Key Notice */}
      {!geminiConfigured && (
        <div className="rounded-2xl border border-amber-200 dark:border-amber-500/30 bg-amber-50/90 dark:bg-amber-500/10 px-5 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="text-sm text-amber-900 dark:text-amber-200">
            <strong>AI generation needs a Gemini API key.</strong> You can still upload notes, create cards manually, and study with spaced repetition.
          </div>
          <Link
            to="/settings"
            className="text-xs font-bold px-3.5 py-1.5 rounded-xl bg-amber-500 text-white hover:bg-amber-600 transition whitespace-nowrap self-start sm:self-auto"
          >
            Setup Guide →
          </Link>
        </div>
      )}

      {/* Pill Tabs */}
      <div className="surface-card p-1.5 rounded-2xl inline-flex gap-1 overflow-x-auto max-w-full">
        {[
          { id: "materials", label: "Sources", count: documents.length, icon: FileText },
          { id: "summaries", label: "Summaries", count: summaries.length, icon: BookOpen },
          { id: "flashcards", label: "Flashcards", count: deck.card_count, icon: Layers },
        ].map((tab) => {
          const Icon = tab.icon;
          const active = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id as typeof activeTab)}
              className={`inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm font-bold transition-all whitespace-nowrap ${
                active
                  ? "bg-gradient-to-r from-emerald-600 to-green-600 text-white shadow-md shadow-emerald-500/25"
                  : "text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-white/[0.06] hover:text-slate-900 dark:hover:text-white"
              }`}
            >
              <Icon className="w-4 h-4" />
              {tab.label}
              <span
                className={`text-[11px] font-mono px-1.5 py-0.5 rounded-full tabular-nums ${
                  active
                    ? "bg-white/20 text-white"
                    : "bg-slate-200/80 dark:bg-white/10 text-slate-600 dark:text-slate-300"
                }`}
              >
                {tab.count}
              </span>
            </button>
          );
        })}
      </div>

      {/* Tab Content: Sources */}
      {activeTab === "materials" && (
        <div className="space-y-4">
          {documents.length > 0 && (
            <div className="surface-card rounded-2xl px-5 py-3.5 flex flex-wrap items-center gap-5 text-xs">
              <div className="flex items-center gap-2.5">
                <span className="text-slate-500 dark:text-slate-400 font-semibold">Summary depth</span>
                <select
                  value={summaryDepth}
                  onChange={(e) => setSummaryDepth(e.target.value as typeof summaryDepth)}
                  className="rounded-xl border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-white/[0.06] px-3 py-1.5 text-xs font-semibold text-slate-800 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-emerald-500/40"
                >
                  <option value="concise">Concise</option>
                  <option value="standard">Standard</option>
                  <option value="detailed">Detailed</option>
                </select>
              </div>
              <div className="flex items-center gap-2.5">
                <span className="text-slate-500 dark:text-slate-400 font-semibold">Flashcards per run</span>
                <select
                  value={cardCount}
                  onChange={(e) => setCardCount(Number(e.target.value))}
                  className="rounded-xl border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-white/[0.06] px-3 py-1.5 text-xs font-semibold text-slate-800 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-emerald-500/40"
                >
                  {[5, 8, 10, 15, 20].map((n) => (
                    <option key={n} value={n}>
                      {n} cards
                    </option>
                  ))}
                </select>
              </div>
            </div>
          )}

          {documents.length === 0 ? (
            <div className="surface-card rounded-3xl border-2 border-dashed border-slate-300 dark:border-slate-700 p-12 text-center">
              <div className="mx-auto w-14 h-14 rounded-2xl bg-emerald-50 dark:bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 flex items-center justify-center mb-4">
                <FileText className="w-7 h-7" />
              </div>
              <h3 className="text-lg font-extrabold text-slate-900 dark:text-white">No study materials yet</h3>
              <p className="mt-1.5 text-sm text-slate-500 max-w-sm mx-auto">
                Upload a PDF, DOCX, TXT, or Markdown file — or paste lecture notes directly.
              </p>
              <button onClick={() => setUploadOpen(true)} className="btn-primary mt-6 px-5 py-2.5 rounded-xl text-sm">
                <Upload className="w-4 h-4" />
                Add First Material
              </button>
            </div>
          ) : (
            <div className="space-y-3.5">
              {documents.map((doc) => {
                const isBusy = generatingDocId === doc.id;
                return (
                  <div
                    key={doc.id}
                    className="surface-card surface-card-hover rounded-2xl p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4"
                  >
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2 mb-1.5">
                        <span
                          className={`text-[10px] font-mono font-extrabold uppercase px-2 py-0.5 rounded-md ${
                            SOURCE_STYLE[doc.source_type] ?? SOURCE_STYLE.txt
                          }`}
                        >
                          {doc.source_type}
                        </span>
                        <span className="text-xs font-medium text-slate-500 dark:text-slate-400 tabular-nums">
                          {doc.word_count.toLocaleString()} words
                          {doc.page_count ? ` · ${doc.page_count} pages` : ""}
                        </span>
                      </div>
                      <h3 className="text-base font-bold text-slate-900 dark:text-white truncate">
                        {doc.title}
                      </h3>
                      <p className="mt-1 text-xs text-slate-500 dark:text-slate-400 line-clamp-2 leading-relaxed">
                        {doc.preview_text}
                      </p>
                    </div>

                    <div className="flex flex-wrap items-center gap-2 shrink-0">
                      <button
                        disabled={isBusy}
                        onClick={() => handleGenerateSummary(doc)}
                        className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl text-xs font-bold bg-emerald-600/10 text-emerald-700 dark:bg-emerald-500/20 dark:text-emerald-200 hover:bg-emerald-600 hover:text-white dark:hover:bg-emerald-500 border border-emerald-500/20 disabled:opacity-60 transition-all"
                      >
                        {isBusy && generatingType === "summary" ? (
                          <Loader2 className="w-3.5 h-3.5 animate-spin" />
                        ) : (
                          <Sparkles className="w-3.5 h-3.5" />
                        )}
                        {isBusy && generatingType === "summary" ? "Summarizing…" : "Generate Summary"}
                      </button>
                      <button
                        disabled={isBusy}
                        onClick={() => handleGenerateCards(doc)}
                        className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl text-xs font-bold bg-emerald-600/10 text-emerald-700 dark:bg-emerald-500/20 dark:text-emerald-200 hover:bg-emerald-600 hover:text-white dark:hover:bg-emerald-500 border border-emerald-500/20 disabled:opacity-60 transition-all"
                      >
                        {isBusy && generatingType === "cards" ? (
                          <Loader2 className="w-3.5 h-3.5 animate-spin" />
                        ) : (
                          <Layers className="w-3.5 h-3.5" />
                        )}
                        {isBusy && generatingType === "cards"
                          ? "Generating…"
                          : `Generate ${cardCount} Cards`}
                      </button>
                      <button
                        onClick={() =>
                          setConfirmState({
                            title: `Delete "${doc.title}"?`,
                            description: "This removes the source document and any summaries generated from it. Existing flashcards are kept.",
                            onConfirm: async () => {
                              await api.deleteDocument(doc.id);
                              await refreshAll();
                              notify("Source deleted.", "info");
                            },
                          })
                        }
                        className="p-2.5 rounded-xl text-slate-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-500/15 transition"
                        title="Delete document"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* Tab Content: Summaries */}
      {activeTab === "summaries" && (
        <div className="space-y-6">
          {summaries.length === 0 ? (
            <div className="surface-card rounded-3xl border-2 border-dashed border-slate-300 dark:border-slate-700 p-12 text-center">
              <BookOpen className="w-9 h-9 text-slate-400 mx-auto mb-3" />
              <h3 className="text-lg font-extrabold text-slate-900 dark:text-white">No summaries generated yet</h3>
              <p className="mt-1 text-sm text-slate-500">
                Go to the Sources tab and click “Generate Summary” on any uploaded document.
              </p>
            </div>
          ) : (
            summaries.map((summary) => (
              <SummaryView
                key={summary.id}
                summary={summary}
                onDelete={(s) =>
                  setConfirmState({
                    title: `Delete summary "${s.title}"?`,
                    description: "This cannot be undone, though you can regenerate a fresh summary anytime.",
                    onConfirm: async () => {
                      await api.deleteSummary(s.id);
                      await refreshAll();
                      notify("Summary deleted.", "info");
                    },
                  })
                }
              />
            ))
          )}
        </div>
      )}

      {/* Tab Content: Flashcards */}
      {activeTab === "flashcards" && (
        <div className="space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-center gap-2.5 flex-1">
              <div className="relative flex-1 max-w-sm">
                <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  value={cardSearch}
                  onChange={(e) => setCardSearch(e.target.value)}
                  placeholder="Search questions, answers, or tags…"
                  className="w-full rounded-xl border border-slate-200 dark:border-white/10 bg-white/85 dark:bg-[#0F1A14]/85 pl-10 pr-3.5 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500/40"
                />
              </div>
              <select
                value={cardDiffFilter}
                onChange={(e) => setCardDiffFilter(e.target.value)}
                className="rounded-xl border border-slate-200 dark:border-white/10 bg-white/85 dark:bg-[#0F1A14]/85 px-3.5 py-2.5 text-sm font-medium"
              >
                <option value="">All levels</option>
                <option value="easy">Easy</option>
                <option value="medium">Medium</option>
                <option value="hard">Hard</option>
              </select>
            </div>

            <div className="flex items-center gap-2">
              {deck.card_count > 0 && (
                <a
                  href={api.exportCsvUrl(deck.id)}
                  className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl text-xs font-bold surface-card text-slate-700 dark:text-slate-200 hover:border-emerald-400 transition"
                >
                  <Download className="w-3.5 h-3.5" />
                  Export CSV
                </a>
              )}
              <button
                onClick={() => {
                  setEditingCard(null);
                  setCardModalOpen(true);
                }}
                className="btn-primary px-4 py-2.5 rounded-xl text-xs"
              >
                <Plus className="w-3.5 h-3.5" />
                Add Card
              </button>
            </div>
          </div>

          {cards.length === 0 ? (
            <div className="surface-card rounded-3xl border-2 border-dashed border-slate-300 dark:border-slate-700 p-12 text-center">
              <Layers className="w-9 h-9 text-slate-400 mx-auto mb-3" />
              <h3 className="text-lg font-extrabold text-slate-900 dark:text-white">No flashcards found</h3>
              <p className="mt-1 text-sm text-slate-500">
                {cardSearch || cardDiffFilter
                  ? "Try clearing your search or difficulty filter."
                  : "Generate cards automatically from a source or add one manually."}
              </p>
            </div>
          ) : (
            <div className="grid gap-3.5">
              {cards.map((card) => (
                <div
                  key={card.id}
                  className="surface-card surface-card-hover rounded-2xl p-5"
                >
                  <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
                    <div className="grid md:grid-cols-2 gap-5 flex-1 min-w-0">
                      <div>
                        <div className="text-[10px] font-extrabold uppercase tracking-[0.14em] text-emerald-500 mb-1.5">
                          Question
                        </div>
                        <p className="text-sm font-bold text-slate-900 dark:text-white leading-relaxed">
                          {card.front}
                        </p>
                      </div>
                      <div className="md:border-l md:border-slate-200/80 md:dark:border-white/[0.08] md:pl-5">
                        <div className="text-[10px] font-extrabold uppercase tracking-[0.14em] text-emerald-500 mb-1.5">
                          Answer
                        </div>
                        <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                          {card.back}
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        onClick={() => handleResetCard(card)}
                        className="p-2 rounded-xl text-slate-400 hover:text-amber-600 hover:bg-amber-50 dark:hover:bg-amber-500/15 transition"
                        title="Reset SM-2 progress"
                      >
                        <RotateCcw className="w-4 h-4" />
                      </button>
                      <button
                        onClick={() => {
                          setEditingCard(card);
                          setCardModalOpen(true);
                        }}
                        className="p-2 rounded-xl text-slate-400 hover:text-emerald-600 hover:bg-emerald-50 dark:hover:bg-emerald-500/15 transition"
                        title="Edit flashcard"
                      >
                        <Pencil className="w-4 h-4" />
                      </button>
                      <button
                        onClick={() =>
                          setConfirmState({
                            title: "Delete this flashcard?",
                            description: "This card and its review history will be permanently removed.",
                            onConfirm: async () => {
                              await api.deleteFlashcard(card.id);
                              await refreshAll();
                              notify("Flashcard deleted.", "info");
                            },
                          })
                        }
                        className="p-2 rounded-xl text-slate-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-500/15 transition"
                        title="Delete flashcard"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>

                  <div className="mt-4 pt-3 border-t border-slate-100 dark:border-white/[0.06] flex flex-wrap items-center justify-between gap-2 text-xs">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span
                        className={`px-2.5 py-0.5 rounded-full font-bold capitalize ${
                          DIFF_BADGE[card.difficulty]
                        }`}
                      >
                        {card.difficulty}
                      </span>
                      {card.is_mastered ? (
                        <span className="px-2.5 py-0.5 rounded-full font-bold bg-emerald-100 text-emerald-800 dark:bg-emerald-500/20 dark:text-emerald-300">
                          ✓ Mastered
                        </span>
                      ) : card.is_due ? (
                        <span className="px-2.5 py-0.5 rounded-full font-bold bg-emerald-100 text-emerald-800 dark:bg-emerald-500/20 dark:text-emerald-300">
                          Due now
                        </span>
                      ) : null}
                      {card.tags.map((tag) => (
                        <span
                          key={tag}
                          className="px-2 py-0.5 rounded-full bg-slate-100 dark:bg-white/[0.07] text-slate-500 dark:text-slate-400 font-mono text-[11px]"
                        >
                          #{tag}
                        </span>
                      ))}
                    </div>
                    <div className="text-slate-400 font-mono text-[11px] tabular-nums">
                      interval {card.interval_days}d · ease {card.ease_factor.toFixed(2)} · reps {card.repetitions}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Modals */}
      <UploadModal
        open={uploadOpen}
        deckId={deckId}
        onClose={() => setUploadOpen(false)}
        onAdded={async () => {
          await refreshAll();
        }}
      />
      <DeckModal
        open={editDeckOpen}
        initial={deck}
        onClose={() => setEditDeckOpen(false)}
        onSave={async (payload) => {
          await api.updateDeck(deckId, payload);
          await refreshAll();
          notify("Deck updated.", "success");
        }}
      />
      <FlashcardModal
        open={cardModalOpen}
        initial={editingCard}
        onClose={() => {
          setCardModalOpen(false);
          setEditingCard(null);
        }}
        onSave={handleSaveCard}
      />
      <ConfirmDialog
        open={Boolean(confirmState)}
        title={confirmState?.title ?? ""}
        description={confirmState?.description ?? ""}
        confirmLabel="Delete"
        onCancel={() => setConfirmState(null)}
        onConfirm={async () => {
          if (!confirmState) return;
          const fn = confirmState.onConfirm;
          setConfirmState(null);
          await fn();
        }}
      />
    </div>
  );
}
