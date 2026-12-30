import { useEffect, useState, type FormEvent } from "react";
import { Check, X } from "lucide-react";
import type { Deck } from "../types";

const DECK_COLORS = [
  "#15803D", // Forest Green
  "#047857", // Deep Emerald
  "#0F766E", // Pine Teal
  "#4D7C0F", // Moss Lime
  "#B45309", // Woodland Amber
  "#BE123C", // Berry Rose
  "#0369A1", // Lake Blue
  "#334155", // Slate Stone
];

interface DeckModalProps {
  open: boolean;
  initial?: Deck | null;
  onClose: () => void;
  onSave: (payload: { title: string; description: string; subject: string; color: string }) => Promise<void>;
}

export function DeckModal({ open, initial, onClose, onSave }: DeckModalProps) {
  const [title, setTitle] = useState("");
  const [subject, setSubject] = useState("");
  const [description, setDescription] = useState("");
  const [color, setColor] = useState(DECK_COLORS[0]);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (open) {
      setTitle(initial?.title ?? "");
      setSubject(initial?.subject ?? "");
      setDescription(initial?.description ?? "");
      setColor(initial?.color ?? DECK_COLORS[0]);
    }
  }, [open, initial]);

  if (!open) return null;

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (!title.trim()) return;
    setSaving(true);
    try {
      await onSave({
        title: title.trim(),
        subject: subject.trim() || "General",
        description: description.trim(),
        color,
      });
      onClose();
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 backdrop-blur-sm p-4">
      <div className="w-full max-w-lg rounded-3xl bg-white dark:bg-[#101D16] border border-slate-200 dark:border-white/10 shadow-2xl overflow-hidden animate-fade-up">
        <div
          className="h-1.5 w-full"
          style={{ backgroundImage: `linear-gradient(90deg, ${color}, ${color}99)` }}
        />
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-100 dark:border-white/[0.07]">
          <h2 className="text-lg font-extrabold text-slate-900 dark:text-white">
            {initial ? "Edit Study Deck" : "Create Study Deck"}
          </h2>
          <button
            onClick={onClose}
            className="p-1.5 rounded-xl text-slate-400 hover:text-slate-700 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-white/10 transition"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          <div>
            <label className="block text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-1.5">
              Deck title *
            </label>
            <input
              autoFocus
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g., Operating Systems — Midterm"
              className="w-full rounded-xl border border-slate-200 dark:border-white/10 bg-slate-50/80 dark:bg-white/[0.04] px-3.5 py-2.5 text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-emerald-500/40 focus:border-emerald-500"
            />
          </div>

          <div>
            <label className="block text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-1.5">
              Subject / Tag
            </label>
            <input
              value={subject}
              onChange={(e) => setSubject(e.target.value)}
              placeholder="e.g., Computer Science, Biology, History"
              className="w-full rounded-xl border border-slate-200 dark:border-white/10 bg-slate-50/80 dark:bg-white/[0.04] px-3.5 py-2.5 text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-emerald-500/40 focus:border-emerald-500"
            />
          </div>

          <div>
            <label className="block text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-1.5">
              Description
            </label>
            <textarea
              rows={3}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Optional notes on what this deck covers…"
              className="w-full rounded-xl border border-slate-200 dark:border-white/10 bg-slate-50/80 dark:bg-white/[0.04] px-3.5 py-2.5 text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-emerald-500/40 focus:border-emerald-500 resize-none"
            />
          </div>

          <div>
            <label className="block text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-2.5">
              Accent color
            </label>
            <div className="flex items-center gap-2.5 flex-wrap">
              {DECK_COLORS.map((c) => (
                <button
                  key={c}
                  type="button"
                  onClick={() => setColor(c)}
                  className={`w-9 h-9 rounded-full flex items-center justify-center transition-all ${
                    color === c
                      ? "scale-110 ring-2 ring-offset-2 ring-slate-900 dark:ring-white dark:ring-offset-[#101D16] shadow-md"
                      : "hover:scale-105 opacity-85 hover:opacity-100"
                  }`}
                  style={{ backgroundColor: c }}
                  aria-label={`Select color ${c}`}
                >
                  {color === c && <Check className="w-4 h-4 text-white" strokeWidth={3} />}
                </button>
              ))}
            </div>
          </div>

          <div className="pt-3 flex items-center justify-end gap-2.5">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2.5 rounded-xl text-sm font-semibold text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-white/10 transition"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving || !title.trim()}
              className="btn-primary px-5 py-2.5 rounded-xl text-sm"
            >
              {saving ? "Saving…" : initial ? "Save Changes" : "Create Deck"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
