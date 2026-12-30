import { useRef, useState, type DragEvent, type FormEvent } from "react";
import { FileText, Upload, X } from "lucide-react";
import { api } from "../api/client";
import type { StudyDocument } from "../types";
import { useToast } from "./Toast";

interface UploadModalProps {
  open: boolean;
  deckId: number;
  onClose: () => void;
  onAdded: (doc: StudyDocument) => void;
}

export function UploadModal({ open, deckId, onClose, onAdded }: UploadModalProps) {
  const { notify } = useToast();
  const [tab, setTab] = useState<"upload" | "paste">("upload");
  const [file, setFile] = useState<File | null>(null);
  const [title, setTitle] = useState("");
  const [content, setContent] = useState("");
  const [dragging, setDragging] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  if (!open) return null;

  function resetAndClose() {
    setFile(null);
    setTitle("");
    setContent("");
    setDragging(false);
    onClose();
  }

  function handleDrop(e: DragEvent<HTMLDivElement>) {
    e.preventDefault();
    setDragging(false);
    const dropped = e.dataTransfer.files?.[0];
    if (dropped) {
      setFile(dropped);
      if (!title) setTitle(dropped.name.replace(/\.[^.]+$/, "").replace(/[_-]+/g, " "));
    }
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setSubmitting(true);
    try {
      let doc: StudyDocument;
      if (tab === "upload") {
        if (!file) {
          notify("Please select a file to upload.", "error");
          return;
        }
        doc = await api.uploadDocument(deckId, file, title);
      } else {
        if (!title.trim() || content.trim().length < 20) {
          notify("Enter a title and at least 20 characters of notes.", "error");
          return;
        }
        doc = await api.pasteNotes(deckId, { title: title.trim(), content: content.trim() });
      }
      notify(`Added "${doc.title}" (${doc.word_count.toLocaleString()} words).`, "success");
      onAdded(doc);
      resetAndClose();
    } catch (err) {
      notify(err instanceof Error ? err.message : "Failed to add study material.", "error");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 backdrop-blur-sm p-4">
      <div className="w-full max-w-xl rounded-3xl bg-white dark:bg-[#101D16] border border-slate-200 dark:border-white/10 shadow-2xl overflow-hidden animate-fade-up">
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-100 dark:border-white/[0.07]">
          <h2 className="text-lg font-extrabold text-slate-900 dark:text-white">Add Study Material</h2>
          <button
            onClick={resetAndClose}
            className="p-1.5 rounded-xl text-slate-400 hover:text-slate-700 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-white/10 transition"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="px-6 pt-5">
          <div className="grid grid-cols-2 p-1 rounded-2xl bg-slate-100 dark:bg-white/[0.06]">
            <button
              type="button"
              onClick={() => setTab("upload")}
              className={`py-2.5 rounded-xl text-sm font-bold transition-all ${
                tab === "upload"
                  ? "bg-white dark:bg-[#172A20] text-emerald-600 dark:text-emerald-300 shadow-xs"
                  : "text-slate-500 hover:text-slate-800 dark:hover:text-slate-200"
              }`}
            >
              Upload File
            </button>
            <button
              type="button"
              onClick={() => setTab("paste")}
              className={`py-2.5 rounded-xl text-sm font-bold transition-all ${
                tab === "paste"
                  ? "bg-white dark:bg-[#172A20] text-emerald-600 dark:text-emerald-300 shadow-xs"
                  : "text-slate-500 hover:text-slate-800 dark:hover:text-slate-200"
              }`}
            >
              Paste Notes
            </button>
          </div>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          <div>
            <label className="block text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-1.5">
              Title {tab === "paste" ? "*" : "(optional)"}
            </label>
            <input
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              required={tab === "paste"}
              placeholder="e.g., Lecture 6 — Process Scheduling"
              className="w-full rounded-xl border border-slate-200 dark:border-white/10 bg-slate-50/80 dark:bg-white/[0.04] px-3.5 py-2.5 text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-emerald-500/40 focus:border-emerald-500"
            />
          </div>

          {tab === "upload" ? (
            <div
              onDragOver={(e) => {
                e.preventDefault();
                setDragging(true);
              }}
              onDragLeave={() => setDragging(false)}
              onDrop={handleDrop}
              onClick={() => inputRef.current?.click()}
              className={`cursor-pointer rounded-2xl border-2 border-dashed p-9 text-center transition-all ${
                dragging
                  ? "border-emerald-500 bg-emerald-50/80 dark:bg-emerald-500/15 scale-[1.01]"
                  : "border-slate-300/90 dark:border-slate-700 hover:border-emerald-400 hover:bg-emerald-50/40 dark:hover:bg-emerald-500/[0.06]"
              }`}
            >
              <input
                ref={inputRef}
                type="file"
                accept=".pdf,.docx,.txt,.md"
                className="hidden"
                onChange={(e) => {
                  const chosen = e.target.files?.[0];
                  if (chosen) {
                    setFile(chosen);
                    if (!title) setTitle(chosen.name.replace(/\.[^.]+$/, "").replace(/[_-]+/g, " "));
                  }
                }}
              />
              {file ? (
                <div className="flex flex-col items-center gap-2">
                  <div className="p-3.5 rounded-2xl bg-gradient-to-br from-emerald-500 to-green-600 text-white shadow-lg shadow-emerald-500/25">
                    <FileText className="w-6 h-6" />
                  </div>
                  <p className="text-sm font-bold text-slate-900 dark:text-white">{file.name}</p>
                  <p className="text-xs text-slate-500">
                    {(file.size / 1024).toFixed(1)} KB · Click to replace
                  </p>
                </div>
              ) : (
                <div className="flex flex-col items-center gap-2.5">
                  <div className="p-3.5 rounded-2xl bg-emerald-100/80 dark:bg-emerald-500/15 text-emerald-600 dark:text-emerald-400">
                    <Upload className="w-6 h-6" />
                  </div>
                  <p className="text-sm font-bold text-slate-800 dark:text-slate-100">
                    Drop a file here or click to browse
                  </p>
                  <p className="text-xs text-slate-500">
                    Supports PDF, DOCX, TXT, and Markdown (up to 20 MB)
                  </p>
                </div>
              )}
            </div>
          ) : (
            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-1.5">
                Study notes *
              </label>
              <textarea
                rows={8}
                required
                value={content}
                onChange={(e) => setContent(e.target.value)}
                placeholder="Paste your lecture notes, textbook excerpt, or Markdown outline here…"
                className="w-full rounded-xl border border-slate-200 dark:border-white/10 bg-slate-50/80 dark:bg-white/[0.04] px-3.5 py-2.5 text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-emerald-500/40 focus:border-emerald-500 resize-y"
              />
              <p className="mt-1.5 text-xs font-mono text-slate-500 text-right tabular-nums">
                {content.trim() ? content.trim().split(/\s+/).length.toLocaleString() : 0} words
              </p>
            </div>
          )}

          <div className="pt-2 flex items-center justify-end gap-2.5">
            <button
              type="button"
              onClick={resetAndClose}
              className="px-4 py-2.5 rounded-xl text-sm font-semibold text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-white/10 transition"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting || (tab === "upload" ? !file : !title.trim() || content.trim().length < 20)}
              className="btn-primary px-5 py-2.5 rounded-xl text-sm"
            >
              {submitting ? "Processing…" : "Save Material"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
