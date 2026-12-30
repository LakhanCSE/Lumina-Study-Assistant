import { BookOpen, GraduationCap, Lightbulb, ListChecks, Sparkles, Trash2 } from "lucide-react";
import type { Summary } from "../types";

interface SummaryViewProps {
  summary: Summary;
  onDelete?: (summary: Summary) => void;
}

const IMPORTANCE_STYLES = {
  high: "bg-emerald-100/80 text-emerald-800 border-emerald-200 dark:bg-emerald-500/20 dark:text-emerald-200 dark:border-emerald-400/30",
  medium: "bg-amber-100/80 text-amber-800 border-amber-200 dark:bg-amber-500/20 dark:text-amber-200 dark:border-amber-400/30",
  low: "bg-slate-100 text-slate-600 border-slate-200 dark:bg-white/10 dark:text-slate-300 dark:border-white/10",
};

const IMPORTANCE_BAR = {
  high: "border-l-emerald-500",
  medium: "border-l-amber-500",
  low: "border-l-slate-400",
};

export function SummaryView({ summary, onDelete }: SummaryViewProps) {
  return (
    <article className="surface-card rounded-3xl overflow-hidden animate-fade-up">
      {/* Header Banner */}
      <div className="relative px-7 py-6 border-b border-slate-200/70 dark:border-white/[0.07] flex items-start justify-between gap-4 bg-gradient-to-r from-emerald-50/80 via-white to-green-50/50 dark:from-emerald-500/10 dark:via-[#0F1A14] dark:to-green-500/10">
        <div>
          <div className="inline-flex items-center gap-2 text-xs font-bold text-emerald-600 dark:text-emerald-300 mb-2">
            <span className="p-1 rounded-lg bg-emerald-600 text-white shadow-sm shadow-emerald-500/30">
              <Sparkles className="w-3 h-3" />
            </span>
            <span>Structured Study Guide</span>
            <span className="text-slate-300 dark:text-slate-700">·</span>
            <span className="text-[11px] font-mono px-2 py-0.5 rounded-full bg-white/80 dark:bg-white/10 text-slate-600 dark:text-slate-300 border border-slate-200/70 dark:border-white/10">
              {summary.model_name}
            </span>
          </div>
          <h3 className="text-2xl font-extrabold tracking-tight text-slate-900 dark:text-white">
            {summary.title}
          </h3>
        </div>
        {onDelete && (
          <button
            onClick={() => onDelete(summary)}
            className="p-2 rounded-xl text-slate-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-500/15 transition"
            title="Delete summary"
          >
            <Trash2 className="w-4 h-4" />
          </button>
        )}
      </div>

      <div className="p-7 space-y-8">
        {/* TL;DR Executive Overview */}
        <section className="relative overflow-hidden rounded-2xl bg-gradient-to-br from-emerald-600 to-green-600 p-5 sm:p-6 text-white shadow-lg shadow-emerald-500/20">
          <div className="pointer-events-none absolute -top-10 -right-10 w-36 h-36 rounded-full bg-white/15 blur-2xl" />
          <div className="relative">
            <div className="text-[11px] font-bold uppercase tracking-[0.14em] text-emerald-100 mb-2">
              TL;DR Executive Overview
            </div>
            <p className="text-sm sm:text-[15px] leading-relaxed text-white/95 font-medium">
              {summary.tldr}
            </p>
          </div>
        </section>

        {/* Key Concepts */}
        {summary.key_concepts.length > 0 && (
          <section>
            <div className="flex items-center gap-2.5 mb-4">
              <span className="p-1.5 rounded-lg bg-emerald-100 dark:bg-emerald-500/20 text-emerald-600 dark:text-emerald-300">
                <BookOpen className="w-4 h-4" />
              </span>
              <h4 className="text-sm font-extrabold text-slate-900 dark:text-white uppercase tracking-wider">
                Core Concepts
              </h4>
            </div>
            <div className="grid sm:grid-cols-2 gap-3.5">
              {summary.key_concepts.map((concept, idx) => (
                <div
                  key={`${concept.term}-${idx}`}
                  className={`rounded-2xl border border-slate-200/80 dark:border-white/[0.08] border-l-4 ${
                    IMPORTANCE_BAR[concept.importance] ?? IMPORTANCE_BAR.medium
                  } bg-slate-50/70 dark:bg-white/[0.03] p-4 hover:bg-white dark:hover:bg-white/[0.06] transition-colors`}
                >
                  <div className="flex items-center justify-between gap-2 mb-1.5">
                    <span className="font-bold text-sm text-slate-900 dark:text-white">
                      {concept.term}
                    </span>
                    <span
                      className={`text-[10px] font-bold uppercase px-2 py-0.5 rounded-full border ${
                        IMPORTANCE_STYLES[concept.importance] ?? IMPORTANCE_STYLES.medium
                      }`}
                    >
                      {concept.importance}
                    </span>
                  </div>
                  <p className="text-xs leading-relaxed text-slate-600 dark:text-slate-300">
                    {concept.explanation}
                  </p>
                </div>
              ))}
            </div>
          </section>
        )}

        {/* Bullet Notes */}
        {summary.bullet_points.length > 0 && (
          <section>
            <div className="flex items-center gap-2.5 mb-4">
              <span className="p-1.5 rounded-lg bg-emerald-100 dark:bg-emerald-500/20 text-emerald-600 dark:text-emerald-300">
                <ListChecks className="w-4 h-4" />
              </span>
              <h4 className="text-sm font-extrabold text-slate-900 dark:text-white uppercase tracking-wider">
                Key Study Notes
              </h4>
            </div>
            <ul className="space-y-2.5">
              {summary.bullet_points.map((point, idx) => (
                <li
                  key={idx}
                  className="flex items-start gap-3 text-sm text-slate-700 dark:text-slate-200 leading-relaxed rounded-xl px-3 py-2 hover:bg-slate-50 dark:hover:bg-white/[0.03] transition-colors"
                >
                  <span className="mt-1.5 w-2 h-2 rounded-full bg-gradient-to-br from-emerald-500 to-green-500 shrink-0 ring-4 ring-emerald-500/15" />
                  <span>{point}</span>
                </li>
              ))}
            </ul>
          </section>
        )}

        {/* Glossary */}
        {summary.glossary.length > 0 && (
          <section>
            <div className="flex items-center gap-2.5 mb-4">
              <span className="p-1.5 rounded-lg bg-green-100 dark:bg-green-500/20 text-green-600 dark:text-green-300">
                <GraduationCap className="w-4 h-4" />
              </span>
              <h4 className="text-sm font-extrabold text-slate-900 dark:text-white uppercase tracking-wider">
                Glossary
              </h4>
            </div>
            <div className="divide-y divide-slate-200/70 dark:divide-white/[0.07] rounded-2xl border border-slate-200/80 dark:border-white/[0.08] overflow-hidden">
              {summary.glossary.map((item, idx) => (
                <div
                  key={`${item.term}-${idx}`}
                  className="px-5 py-3 flex flex-col sm:flex-row sm:items-baseline gap-1 sm:gap-5 bg-white/70 dark:bg-white/[0.02] hover:bg-emerald-50/40 dark:hover:bg-emerald-500/[0.06] transition-colors"
                >
                  <dt className="text-sm font-bold text-emerald-700 dark:text-emerald-300 sm:w-48 shrink-0">
                    {item.term}
                  </dt>
                  <dd className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                    {item.definition}
                  </dd>
                </div>
              ))}
            </div>
          </section>
        )}

        {/* Exam Tips */}
        {summary.exam_tips.length > 0 && (
          <section className="rounded-2xl bg-gradient-to-br from-amber-50 to-orange-50/70 dark:from-amber-500/10 dark:to-orange-500/5 border border-amber-200/90 dark:border-amber-500/25 p-5">
            <div className="flex items-center gap-2.5 mb-3 text-amber-800 dark:text-amber-300">
              <span className="p-1.5 rounded-lg bg-amber-500/20">
                <Lightbulb className="w-4 h-4" />
              </span>
              <h4 className="text-xs font-extrabold uppercase tracking-wider">Exam Tips & Pitfalls</h4>
            </div>
            <ul className="space-y-2">
              {summary.exam_tips.map((tip, idx) => (
                <li
                  key={idx}
                  className="flex items-start gap-2.5 text-sm text-amber-950/90 dark:text-amber-100/90 leading-relaxed"
                >
                  <span className="font-bold text-amber-600 dark:text-amber-400">→</span>
                  <span>{tip}</span>
                </li>
              ))}
            </ul>
          </section>
        )}
      </div>
    </article>
  );
}
