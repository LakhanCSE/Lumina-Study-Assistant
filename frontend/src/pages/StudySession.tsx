import { useCallback, useEffect, useState } from "react";
import { Link, useNavigate, useParams, useSearchParams } from "react-router-dom";
import { ArrowLeft, CheckCircle2, Eye, HelpCircle, Loader2, RotateCcw, Sparkles } from "lucide-react";
import { api } from "../api/client";
import type { Flashcard } from "../types";
import { useToast } from "../components/Toast";

interface StudySessionProps {
  onRefreshGlobal: () => Promise<void>;
}

const RATINGS: { value: 1 | 2 | 3 | 4; label: string; key: string; style: string; dot: string }[] = [
  {
    value: 1,
    label: "Again",
    key: "1",
    dot: "bg-rose-500",
    style:
      "border-rose-200 dark:border-rose-500/30 bg-rose-50/80 dark:bg-rose-500/10 text-rose-700 dark:text-rose-200 hover:bg-rose-500 hover:text-white hover:border-rose-500 hover:shadow-lg hover:shadow-rose-500/25",
  },
  {
    value: 2,
    label: "Hard",
    key: "2",
    dot: "bg-amber-500",
    style:
      "border-amber-200 dark:border-amber-500/30 bg-amber-50/80 dark:bg-amber-500/10 text-amber-800 dark:text-amber-200 hover:bg-amber-500 hover:text-white hover:border-amber-500 hover:shadow-lg hover:shadow-amber-500/25",
  },
  {
    value: 3,
    label: "Good",
    key: "3",
    dot: "bg-emerald-500",
    style:
      "border-emerald-200 dark:border-emerald-500/30 bg-emerald-50/80 dark:bg-emerald-500/10 text-emerald-700 dark:text-emerald-200 hover:bg-emerald-500 hover:text-white hover:border-emerald-500 hover:shadow-lg hover:shadow-emerald-500/25",
  },
  {
    value: 4,
    label: "Easy",
    key: "4",
    dot: "bg-emerald-500",
    style:
      "border-emerald-200 dark:border-emerald-500/30 bg-emerald-50/80 dark:bg-emerald-500/10 text-emerald-700 dark:text-emerald-200 hover:bg-emerald-600 hover:text-white hover:border-emerald-600 hover:shadow-lg hover:shadow-emerald-500/25",
  },
];

export function StudySession({ onRefreshGlobal }: StudySessionProps) {
  const { deckId } = useParams();
  const [searchParams] = useSearchParams();
  const cram = searchParams.get("cram") === "true";
  const numericDeckId = deckId ? Number(deckId) : undefined;
  const navigate = useNavigate();
  const { notify } = useToast();

  const [queue, setQueue] = useState<Flashcard[]>([]);
  const [totalInitial, setTotalInitial] = useState(0);
  const [completed, setCompleted] = useState(0);
  const [counts, setCounts] = useState({ 1: 0, 2: 0, 3: 0, 4: 0 });
  const [flipped, setFlipped] = useState(false);
  const [showHint, setShowHint] = useState(false);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);

  const loadQueue = useCallback(async () => {
    setLoading(true);
    try {
      const cards = await api.getDueCards(numericDeckId, cram);
      setQueue(cards);
      setTotalInitial(cards.length);
      setCompleted(0);
      setCounts({ 1: 0, 2: 0, 3: 0, 4: 0 });
      setFlipped(false);
      setShowHint(false);
    } catch (err) {
      notify(err instanceof Error ? err.message : "Failed to load review queue.", "error");
    } finally {
      setLoading(false);
    }
  }, [numericDeckId, cram, notify]);

  useEffect(() => {
    void loadQueue();
  }, [loadQueue]);

  const current = queue[0];

  const handleRate = useCallback(
    async (rating: 1 | 2 | 3 | 4) => {
      if (!current || submitting) return;
      setSubmitting(true);
      try {
        const res = await api.submitReview(current.id, rating);
        setCounts((prev) => ({ ...prev, [rating]: prev[rating] + 1 }));

        if (rating === 1) {
          setQueue((prev) => [...prev.slice(1), res.flashcard]);
          notify("Card re-queued for another try this session.", "info");
        } else {
          setQueue((prev) => prev.slice(1));
          setCompleted((prev) => prev + 1);
        }

        setFlipped(false);
        setShowHint(false);
        void onRefreshGlobal();
      } catch (err) {
        notify(err instanceof Error ? err.message : "Failed to record review.", "error");
      } finally {
        setSubmitting(false);
      }
    },
    [current, submitting, notify, onRefreshGlobal]
  );

  useEffect(() => {
    function onKeyDown(e: KeyboardEvent) {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
      if (e.key === "Escape") {
        navigate(numericDeckId ? `/decks/${numericDeckId}` : "/");
        return;
      }
      if (!current) return;
      if (e.key === " ") {
        e.preventDefault();
        setFlipped((f) => !f);
      } else if (e.key.toLowerCase() === "h" && current.hint) {
        setShowHint((h) => !h);
      } else if (flipped && ["1", "2", "3", "4"].includes(e.key)) {
        void handleRate(Number(e.key) as 1 | 2 | 3 | 4);
      }
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [current, flipped, handleRate, navigate, numericDeckId]);

  if (loading) {
    return (
      <div className="py-24 flex items-center justify-center text-emerald-500">
        <Loader2 className="w-7 h-7 animate-spin" />
      </div>
    );
  }

  const backHref = numericDeckId ? `/decks/${numericDeckId}` : "/";

  if (!current) {
    const totalRated = Math.max(1, counts[1] + counts[2] + counts[3] + counts[4]);
    return (
      <div className="max-w-lg mx-auto py-14 text-center space-y-6 animate-fade-up">
        <div className="relative mx-auto w-20 h-20 rounded-3xl bg-gradient-to-br from-emerald-500 to-teal-500 text-white flex items-center justify-center shadow-2xl shadow-emerald-500/30">
          <CheckCircle2 className="w-10 h-10" />
          <Sparkles className="w-5 h-5 text-amber-200 absolute -top-2 -right-2 animate-pulse-soft" />
        </div>
        <div>
          <h1 className="text-3xl sm:text-4xl font-extrabold tracking-tight text-slate-900 dark:text-white">
            {totalInitial === 0 ? "All caught up!" : "Session Complete!"}
          </h1>
          <p className="mt-2.5 text-sm text-slate-500 dark:text-slate-400">
            {totalInitial === 0
              ? "Your spaced-repetition queue is clear. Enjoy the break or add new study notes!"
              : `Awesome focus — you completed ${completed} card${completed === 1 ? "" : "s"} in this session.`}
          </p>
        </div>

        {totalInitial > 0 && (
          <div className="surface-card rounded-3xl p-5 space-y-4">
            <div className="h-3 w-full rounded-full overflow-hidden flex bg-slate-100 dark:bg-white/10">
              <div className="bg-rose-500" style={{ width: `${(counts[1] / totalRated) * 100}%` }} />
              <div className="bg-amber-500" style={{ width: `${(counts[2] / totalRated) * 100}%` }} />
              <div className="bg-emerald-500" style={{ width: `${(counts[3] / totalRated) * 100}%` }} />
              <div className="bg-emerald-500" style={{ width: `${(counts[4] / totalRated) * 100}%` }} />
            </div>
            <div className="grid grid-cols-4 gap-2">
              {[
                { label: "Again", val: counts[1], color: "text-rose-600 dark:text-rose-400" },
                { label: "Hard", val: counts[2], color: "text-amber-600 dark:text-amber-400" },
                { label: "Good", val: counts[3], color: "text-emerald-600 dark:text-emerald-400" },
                { label: "Easy", val: counts[4], color: "text-emerald-600 dark:text-emerald-400" },
              ].map((stat) => (
                <div key={stat.label}>
                  <div className={`text-2xl font-extrabold font-mono tabular-nums ${stat.color}`}>
                    {stat.val}
                  </div>
                  <div className="text-[11px] font-semibold text-slate-500">{stat.label}</div>
                </div>
              ))}
            </div>
          </div>
        )}

        <div className="flex flex-wrap items-center justify-center gap-3">
          <Link to={backHref} className="btn-primary px-6 py-3 rounded-2xl text-sm">
            <ArrowLeft className="w-4 h-4" />
            Return
          </Link>
          {numericDeckId && !cram && (
            <Link
              to={`/study/${numericDeckId}?cram=true`}
              className="inline-flex items-center gap-2 px-5 py-3 rounded-2xl text-sm font-semibold surface-card text-slate-700 dark:text-slate-200 hover:border-emerald-400 transition"
            >
              <RotateCcw className="w-4 h-4" />
              Practice Anyway
            </Link>
          )}
        </div>
      </div>
    );
  }

  const progress = totalInitial > 0 ? Math.min(100, Math.round((completed / totalInitial) * 100)) : 0;

  return (
    <div className="max-w-2xl mx-auto space-y-6 py-2 animate-fade-up">
      {/* Top Bar */}
      <div className="flex items-center justify-between gap-4">
        <Link
          to={backHref}
          className="inline-flex items-center gap-2 px-3 py-1.5 rounded-xl text-sm font-semibold text-slate-600 dark:text-slate-300 hover:bg-white/70 dark:hover:bg-white/[0.06] transition"
        >
          <ArrowLeft className="w-4 h-4" />
          Exit
          <span className="keycap hidden sm:inline-flex">Esc</span>
        </Link>
        <div className="flex items-center gap-3 text-xs font-mono font-semibold text-slate-500 dark:text-slate-400 tabular-nums">
          {cram && (
            <span className="px-2.5 py-1 rounded-full bg-amber-100 text-amber-800 dark:bg-amber-500/20 dark:text-amber-300 font-bold">
              Cram Mode
            </span>
          )}
          <span className="px-3 py-1 rounded-full surface-card">
            {completed} / {totalInitial} · {queue.length} left
          </span>
        </div>
      </div>

      {/* Glowing Progress Bar */}
      <div className="h-2.5 w-full rounded-full bg-slate-200/80 dark:bg-white/[0.08] overflow-hidden p-0.5">
        <div
          className="h-full rounded-full bg-gradient-to-r from-emerald-500 via-green-500 to-emerald-400 shadow-sm shadow-emerald-500/40 transition-all duration-500"
          style={{ width: `${Math.max(progress, 2)}%` }}
        />
      </div>

      {/* 3D Flip Flashcard */}
      <div
        className="flashcard-scene cursor-pointer select-none"
        onClick={() => setFlipped((f) => !f)}
      >
        <div className={`flashcard-inner ${flipped ? "is-flipped" : ""}`}>
          {/* Front */}
          <div className="flashcard-face surface-card rounded-[2rem] p-8 sm:p-11 flex flex-col justify-between shadow-2xl shadow-emerald-500/10 ring-1 ring-slate-200/70 dark:ring-white/[0.08]">
            <div className="flex items-center justify-between text-xs">
              <span className="inline-flex items-center gap-1.5 font-extrabold uppercase tracking-[0.14em] text-emerald-600 dark:text-emerald-400">
                <span className="w-2 h-2 rounded-full bg-emerald-500" />
                Question
              </span>
              <span className="px-2.5 py-1 rounded-full bg-slate-100 dark:bg-white/[0.08] text-slate-600 dark:text-slate-300 font-bold capitalize">
                {current.difficulty}
              </span>
            </div>

            <div className="py-10 text-center">
              <p className="text-2xl sm:text-[28px] font-extrabold font-display text-slate-900 dark:text-white leading-snug tracking-tight">
                {current.front}
              </p>

              {current.hint && showHint && (
                <div
                  className="mt-6 inline-block rounded-2xl bg-amber-50 dark:bg-amber-500/15 border border-amber-200 dark:border-amber-500/30 px-4 py-2.5 text-xs font-medium text-amber-900 dark:text-amber-200 animate-fade-up"
                  onClick={(e) => e.stopPropagation()}
                >
                  <strong>Hint:</strong> {current.hint}
                </div>
              )}
            </div>

            <div className="flex items-center justify-between text-xs text-slate-400">
              <div>
                {current.hint && !showHint ? (
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      setShowHint(true);
                    }}
                    className="inline-flex items-center gap-1.5 text-amber-600 dark:text-amber-400 font-bold hover:underline"
                  >
                    <HelpCircle className="w-3.5 h-3.5" />
                    Show hint
                    <span className="keycap">H</span>
                  </button>
                ) : (
                  <span>&nbsp;</span>
                )}
              </div>
              <span className="inline-flex items-center gap-1.5 font-medium">
                Tap or press <span className="keycap">Space</span>
              </span>
            </div>
          </div>

          {/* Back */}
          <div className="flashcard-face flashcard-back rounded-[2rem] bg-gradient-to-br from-emerald-50 via-white to-emerald-50/60 dark:from-[#0F1F17] dark:via-[#0F1A14] dark:to-[#0F1F24] border border-emerald-200/90 dark:border-emerald-400/25 shadow-2xl shadow-emerald-500/15 p-8 sm:p-11 flex flex-col justify-between">
            <div className="flex items-center justify-between text-xs">
              <span className="inline-flex items-center gap-1.5 font-extrabold uppercase tracking-[0.14em] text-emerald-600 dark:text-emerald-400">
                <span className="w-2 h-2 rounded-full bg-emerald-500" />
                Answer
              </span>
              <span className="font-mono font-semibold text-slate-400 tabular-nums">
                ease {current.ease_factor.toFixed(2)} · reps {current.repetitions}
              </span>
            </div>

            <div className="py-8 text-center space-y-5">
              <p className="text-lg sm:text-2xl font-semibold text-slate-900 dark:text-white leading-relaxed">
                {current.back}
              </p>
              {current.tags.length > 0 && (
                <div className="flex flex-wrap justify-center gap-1.5">
                  {current.tags.map((t) => (
                    <span
                      key={t}
                      className="text-[11px] font-mono font-medium px-2.5 py-0.5 rounded-full bg-slate-900/[0.05] dark:bg-white/[0.08] text-slate-500 dark:text-slate-300"
                    >
                      #{t}
                    </span>
                  ))}
                </div>
              )}
            </div>

            <div className="text-center text-xs font-medium text-slate-400">
              How effortlessly did you recall this?
            </div>
          </div>
        </div>
      </div>

      {/* Controls */}
      {!flipped ? (
        <button
          onClick={() => setFlipped(true)}
          className="btn-primary w-full py-4 rounded-2xl text-sm shadow-xl"
        >
          <Eye className="w-4 h-4" />
          Reveal Answer
          <kbd className="ml-1.5 text-[11px] font-mono px-2 py-0.5 rounded-md bg-white/20 text-white">
            Space
          </kbd>
        </button>
      ) : (
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 animate-fade-up">
          {RATINGS.map((r) => (
            <button
              key={r.value}
              disabled={submitting}
              onClick={() => handleRate(r.value)}
              className={`rounded-2xl border p-4 text-center transition-all duration-200 active:scale-95 disabled:opacity-60 ${r.style}`}
            >
              <div className="text-sm font-extrabold">{r.label}</div>
              <div className="mt-1 text-xs font-mono font-bold opacity-85 tabular-nums">
                {current.next_intervals[String(r.value)] ?? "—"}
              </div>
              <div className="mt-2 text-[10px] font-mono opacity-65">Press {r.key}</div>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
