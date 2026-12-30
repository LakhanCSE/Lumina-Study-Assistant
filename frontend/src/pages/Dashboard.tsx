import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import {
  ArrowRight,
  BookOpen,
  Brain,
  Flame,
  Layers,
  Plus,
  Sparkles,
  Target,
  Trash2,
  TrendingUp,
} from "lucide-react";
import { api } from "../api/client";
import type { DashboardStats, Deck } from "../types";
import { ConfirmDialog } from "../components/ConfirmDialog";
import { DeckModal } from "../components/DeckModal";
import { useToast } from "../components/Toast";

interface DashboardProps {
  decks: Deck[];
  stats: DashboardStats | null;
  loading: boolean;
  onRefresh: () => Promise<void>;
}

export function Dashboard({ decks, stats, loading, onRefresh }: DashboardProps) {
  const navigate = useNavigate();
  const { notify } = useToast();
  const [modalOpen, setModalOpen] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<Deck | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [seeding, setSeeding] = useState(false);

  async function handleCreateDeck(payload: { title: string; description: string; subject: string; color: string }) {
    try {
      const created = await api.createDeck(payload);
      await onRefresh();
      notify(`Created deck "${created.title}".`, "success");
      navigate(`/decks/${created.id}`);
    } catch (err) {
      notify(err instanceof Error ? err.message : "Failed to create deck.", "error");
    }
  }

  async function handleSeedSample() {
    setSeeding(true);
    try {
      const deck = await api.seedSampleDeck();
      await onRefresh();
      notify(`Loaded sample deck "${deck.title}"! Try studying the 5 due cards.`, "success");
    } catch (err) {
      notify(err instanceof Error ? err.message : "Failed to load sample deck.", "error");
    } finally {
      setSeeding(false);
    }
  }

  async function handleDeleteDeck() {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await api.deleteDeck(deleteTarget.id);
      await onRefresh();
      notify(`Deleted "${deleteTarget.title}".`, "info");
      setDeleteTarget(null);
    } catch (err) {
      notify(err instanceof Error ? err.message : "Failed to delete deck.", "error");
    } finally {
      setDeleting(false);
    }
  }

  const maxActivity = Math.max(1, ...(stats?.activity_last_7_days.map((p) => p.count) ?? [1]));
  const total7d = (stats?.activity_last_7_days ?? []).reduce((sum, p) => sum + p.count, 0);

  return (
    <div className="space-y-8">
      {/* Hero Banner */}
      <section className="relative overflow-hidden rounded-3xl p-7 sm:p-9 text-white shadow-2xl shadow-emerald-900/25 animate-fade-up"
        style={{
          backgroundImage: "linear-gradient(135deg, #052e16 0%, #14532d 38%, #15803d 74%, #047857 100%)",
        }}
      >
        <div className="pointer-events-none absolute inset-0 hero-dots opacity-35" />
        <div className="pointer-events-none absolute -top-24 -right-20 w-80 h-80 rounded-full bg-emerald-400/25 blur-3xl animate-pulse-soft" />
        <div className="pointer-events-none absolute -bottom-28 left-1/4 w-72 h-72 rounded-full bg-lime-300/15 blur-3xl" />

        <div className="relative flex flex-col lg:flex-row lg:items-center justify-between gap-6">
          <div className="space-y-3 max-w-xl">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white/15 backdrop-blur border border-white/20 text-xs font-semibold tracking-wide">
              <Sparkles className="w-3.5 h-3.5 text-amber-300" />
              Powered by Google Gemini & SM-2 Spaced Repetition
            </div>
            <h1 className="text-3xl sm:text-4xl font-extrabold tracking-tight leading-tight">
              Master any subject,{" "}
              <span className="text-transparent bg-clip-text bg-gradient-to-r from-amber-200 via-white to-lime-200">
                faster than ever.
              </span>
            </h1>
            <p className="text-sm sm:text-base text-emerald-100/90 leading-relaxed">
              Upload PDFs, DOCX files, or lecture notes to generate crystal-clear summaries and high-retention flashcards scheduled precisely when you need to review them.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3 shrink-0">
            {stats && stats.due_cards > 0 ? (
              <Link
                to="/study"
                className="inline-flex items-center gap-2.5 px-6 py-3.5 rounded-2xl text-sm font-bold text-emerald-950 bg-white hover:bg-emerald-50 shadow-xl shadow-slate-950/20 transition-all hover:-translate-y-0.5 active:scale-[0.98]"
              >
                <Brain className="w-4 h-4 text-emerald-600" />
                Study {stats.due_cards} Due Card{stats.due_cards === 1 ? "" : "s"}
                <ArrowRight className="w-4 h-4" />
              </Link>
            ) : null}
            <button
              onClick={() => setModalOpen(true)}
              className="inline-flex items-center gap-2 px-5 py-3.5 rounded-2xl text-sm font-bold text-white bg-white/15 hover:bg-white/25 border border-white/25 backdrop-blur-md transition-all hover:-translate-y-0.5 active:scale-[0.98]"
            >
              <Plus className="w-4 h-4" />
              New Study Deck
            </button>
          </div>
        </div>
      </section>

      {/* Metrics Bento Grid */}
      <section className="grid grid-cols-2 lg:grid-cols-4 gap-4 animate-fade-up delay-75">
        <div className="surface-card surface-card-hover rounded-2xl p-5 flex flex-col justify-between">
          <div className="flex items-center justify-between mb-3">
            <span className="text-xs font-semibold text-slate-500 dark:text-slate-400">Due Today</span>
            <span className="p-2 rounded-xl bg-gradient-to-br from-emerald-500/15 to-green-500/15 text-emerald-600 dark:text-emerald-400 ring-1 ring-emerald-500/20">
              <Brain className="w-4 h-4" />
            </span>
          </div>
          <div>
            <div className="text-3xl font-extrabold font-display tracking-tight text-slate-900 dark:text-white tabular-nums">
              {stats?.due_cards ?? 0}
            </div>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
              <span className="font-semibold text-emerald-600 dark:text-emerald-400 tabular-nums">
                {stats?.reviewed_today ?? 0}
              </span>{" "}
              reviewed today
            </p>
          </div>
        </div>

        <div className="surface-card surface-card-hover rounded-2xl p-5 flex flex-col justify-between">
          <div className="flex items-center justify-between mb-3">
            <span className="text-xs font-semibold text-slate-500 dark:text-slate-400">Mastery</span>
            <span className="p-2 rounded-xl bg-gradient-to-br from-emerald-500/15 to-teal-500/15 text-emerald-600 dark:text-emerald-400 ring-1 ring-emerald-500/20">
              <Target className="w-4 h-4" />
            </span>
          </div>
          <div>
            <div className="text-3xl font-extrabold font-display tracking-tight text-slate-900 dark:text-white tabular-nums">
              {stats?.mastery_percent ?? 0}%
            </div>
            <div className="mt-2 h-1.5 w-full rounded-full bg-slate-200/80 dark:bg-white/10 overflow-hidden">
              <div
                className="h-full rounded-full bg-gradient-to-r from-emerald-500 to-teal-400 transition-all duration-500"
                style={{ width: `${stats?.mastery_percent ?? 0}%` }}
              />
            </div>
            <p className="mt-1.5 text-[11px] text-slate-500 dark:text-slate-400 tabular-nums">
              {stats?.mastered_cards ?? 0} of {stats?.total_cards ?? 0} mastered
            </p>
          </div>
        </div>

        <div className="surface-card surface-card-hover rounded-2xl p-5 flex flex-col justify-between">
          <div className="flex items-center justify-between mb-3">
            <span className="text-xs font-semibold text-slate-500 dark:text-slate-400">Study Streak</span>
            <span className="p-2 rounded-xl bg-gradient-to-br from-amber-500/15 to-orange-500/15 text-amber-600 dark:text-amber-400 ring-1 ring-amber-500/20">
              <Flame className="w-4 h-4" />
            </span>
          </div>
          <div>
            <div className="text-3xl font-extrabold font-display tracking-tight text-slate-900 dark:text-white tabular-nums">
              {stats?.streak_days ?? 0}
              <span className="text-sm font-semibold text-slate-400 ml-1">days</span>
            </div>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400 inline-flex items-center gap-1">
              <TrendingUp className="w-3.5 h-3.5 text-emerald-500" />
              Retention:{" "}
              <span className="font-semibold text-slate-700 dark:text-slate-200 tabular-nums">
                {stats?.retention_rate ?? 100}%
              </span>
            </p>
          </div>
        </div>

        <div className="surface-card surface-card-hover rounded-2xl p-5 flex flex-col justify-between">
          <div className="flex items-center justify-between mb-2">
            <span className="text-xs font-semibold text-slate-500 dark:text-slate-400">7-Day Activity</span>
            <span className="text-[11px] font-mono font-semibold text-emerald-600 dark:text-emerald-400 tabular-nums">
              {total7d} rev
            </span>
          </div>
          <div className="flex items-end justify-between gap-2 h-14 pt-1">
            {(stats?.activity_last_7_days ?? []).map((day) => {
              const pct = day.count > 0 ? Math.max(20, Math.round((day.count / maxActivity) * 100)) : 10;
              return (
                <div
                  key={day.date}
                  className="group/bar flex-1 flex flex-col items-center gap-1.5"
                  title={`${day.date}: ${day.count} reviews`}
                >
                  <div className="w-full flex items-end h-10">
                    <div
                      className={`w-full rounded-t-lg transition-all duration-300 ${
                        day.count > 0
                          ? "bg-gradient-to-t from-emerald-600 via-green-500 to-teal-400 shadow-sm shadow-emerald-500/30 group-hover/bar:brightness-110"
                          : "bg-slate-200/80 dark:bg-white/[0.08]"
                      }`}
                      style={{ height: `${pct}%` }}
                    />
                  </div>
                  <span className="text-[10px] font-mono font-medium text-slate-400 group-hover/bar:text-emerald-500 transition-colors">
                    {day.label[0]}
                  </span>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* Study Decks */}
      <section className="space-y-4 animate-fade-up delay-150">
        <div className="flex items-center justify-between gap-4">
          <h2 className="text-xl font-extrabold tracking-tight text-slate-900 dark:text-white flex items-center gap-2.5">
            <span className="p-2 rounded-xl bg-slate-200/70 dark:bg-white/[0.07] text-slate-700 dark:text-slate-200">
              <Layers className="w-4 h-4" />
            </span>
            Your Decks
            <span className="text-xs font-mono font-bold px-2.5 py-0.5 rounded-full bg-emerald-100/80 dark:bg-emerald-500/20 text-emerald-700 dark:text-emerald-300 tabular-nums">
              {decks.length}
            </span>
          </h2>
          {decks.length > 0 && (
            <button
              onClick={handleSeedSample}
              disabled={seeding}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold text-emerald-600 dark:text-emerald-300 hover:bg-emerald-50 dark:hover:bg-emerald-500/10 transition disabled:opacity-50"
            >
              <BookOpen className="w-3.5 h-3.5" />
              {seeding ? "Loading…" : "Load Sample Deck"}
            </button>
          )}
        </div>

        {loading ? (
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-5">
            {[1, 2, 3].map((n) => (
              <div key={n} className="h-52 rounded-3xl surface-card animate-pulse" />
            ))}
          </div>
        ) : decks.length === 0 ? (
          <div className="surface-card rounded-3xl border-2 border-dashed border-slate-300/90 dark:border-slate-700/80 p-10 sm:p-16 text-center">
            <div className="mx-auto w-16 h-16 rounded-2xl bg-gradient-to-br from-emerald-500 to-green-600 text-white flex items-center justify-center mb-5 shadow-xl shadow-emerald-500/30">
              <Sparkles className="w-8 h-8" />
            </div>
            <h3 className="text-2xl font-extrabold text-slate-900 dark:text-white tracking-tight">
              Create your first study deck
            </h3>
            <p className="mt-2.5 text-sm text-slate-500 dark:text-slate-400 max-w-md mx-auto leading-relaxed">
              Drop in PDFs, DOCX files, or lecture notes to generate structured guides and flashcards — or explore immediately with our sample Neuroscience deck.
            </p>
            <div className="mt-7 flex flex-wrap items-center justify-center gap-3">
              <button onClick={() => setModalOpen(true)} className="btn-primary px-6 py-3 rounded-2xl text-sm">
                <Plus className="w-4 h-4" />
                Create First Deck
              </button>
              <button
                onClick={handleSeedSample}
                disabled={seeding}
                className="inline-flex items-center gap-2 px-5 py-3 rounded-2xl text-sm font-semibold surface-card text-slate-800 dark:text-slate-200 hover:border-emerald-400 transition disabled:opacity-60"
              >
                <BookOpen className="w-4 h-4 text-emerald-500" />
                {seeding ? "Loading sample…" : "Load Sample Deck"}
              </button>
            </div>
          </div>
        ) : (
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-5">
            {decks.map((deck) => (
              <div
                key={deck.id}
                className="group relative surface-card surface-card-hover rounded-3xl flex flex-col overflow-hidden"
              >
                {/* Tinted top glow strip */}
                <div
                  className="h-2 w-full"
                  style={{
                    backgroundImage: `linear-gradient(90deg, ${deck.color}, ${deck.color}bb)`,
                  }}
                />
                <div
                  className="pointer-events-none absolute -top-12 -right-12 w-32 h-32 rounded-full blur-2xl opacity-15 group-hover:opacity-30 transition-opacity duration-300"
                  style={{ backgroundColor: deck.color }}
                />

                <div className="relative p-6 flex-1 flex flex-col">
                  <div className="flex items-start justify-between gap-2">
                    <span
                      className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider px-2.5 py-1 rounded-full"
                      style={{
                        backgroundColor: `${deck.color}18`,
                        color: deck.color,
                      }}
                    >
                      <span
                        className="w-1.5 h-1.5 rounded-full"
                        style={{ backgroundColor: deck.color }}
                      />
                      {deck.subject}
                    </span>

                    <button
                      onClick={(e) => {
                        e.preventDefault();
                        setDeleteTarget(deck);
                      }}
                      className="opacity-0 group-hover:opacity-100 p-1.5 rounded-xl text-slate-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-500/15 transition"
                      aria-label={`Delete ${deck.title}`}
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>

                  <Link to={`/decks/${deck.id}`} className="mt-3.5 block">
                    <h3 className="text-xl font-extrabold text-slate-900 dark:text-white group-hover:text-emerald-600 dark:group-hover:text-emerald-400 transition-colors line-clamp-1">
                      {deck.title}
                    </h3>
                    <p className="mt-1.5 text-xs text-slate-500 dark:text-slate-400 line-clamp-2 leading-relaxed min-h-[2.25rem]">
                      {deck.description || "Upload notes and generate summaries & flashcards."}
                    </p>
                  </Link>

                  <div className="mt-auto pt-5 space-y-4">
                    <div>
                      <div className="flex items-center justify-between text-xs mb-1.5">
                        <span className="font-medium text-slate-500 dark:text-slate-400 tabular-nums">
                          {deck.card_count} cards · {deck.document_count} sources
                        </span>
                        <span className="font-mono font-bold text-emerald-600 dark:text-emerald-400 tabular-nums">
                          {deck.mastery_percent}%
                        </span>
                      </div>
                      <div className="h-2 w-full rounded-full bg-slate-100 dark:bg-white/[0.08] overflow-hidden">
                        <div
                          className="h-full rounded-full transition-all duration-500"
                          style={{
                            width: `${deck.mastery_percent}%`,
                            backgroundImage: `linear-gradient(90deg, ${deck.color}, #10b981)`,
                          }}
                        />
                      </div>
                    </div>

                    <div className="flex items-center justify-between pt-2 border-t border-slate-100 dark:border-white/[0.06]">
                      {deck.due_count > 0 ? (
                        <Link
                          to={`/study/${deck.id}`}
                          className="inline-flex items-center gap-1.5 text-xs font-bold px-3 py-1.5 rounded-full bg-emerald-600 text-white hover:bg-emerald-700 shadow-sm shadow-emerald-500/25 transition"
                        >
                          <Brain className="w-3.5 h-3.5" />
                          {deck.due_count} due
                        </Link>
                      ) : (
                        <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-600 dark:text-emerald-400">
                          <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
                          All caught up
                        </span>
                      )}

                      <Link
                        to={`/decks/${deck.id}`}
                        className="inline-flex items-center gap-1 text-xs font-bold text-slate-700 dark:text-slate-200 hover:text-emerald-600 dark:hover:text-emerald-400 transition group/open"
                      >
                        Open deck
                        <ArrowRight className="w-3.5 h-3.5 transition-transform group-hover/open:translate-x-0.5" />
                      </Link>
                    </div>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      <DeckModal open={modalOpen} onClose={() => setModalOpen(false)} onSave={handleCreateDeck} />
      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title={`Delete "${deleteTarget?.title}"?`}
        description="This permanently removes the deck along with all its uploaded materials, summaries, flashcards, and review history."
        confirmLabel="Delete Deck"
        loading={deleting}
        onCancel={() => setDeleteTarget(null)}
        onConfirm={handleDeleteDeck}
      />
    </div>
  );
}
