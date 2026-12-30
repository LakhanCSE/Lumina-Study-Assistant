import { useState } from "react";
import { CheckCircle2, HardDrive, Keyboard, Loader2, Sparkles, XCircle } from "lucide-react";
import { api } from "../api/client";
import type { HealthStatus } from "../types";
import { useToast } from "../components/Toast";

interface SettingsProps {
  health: HealthStatus | null;
  onRefresh: () => Promise<void>;
}

export function Settings({ health, onRefresh }: SettingsProps) {
  const { notify } = useToast();
  const [testing, setTesting] = useState(false);
  const [testResult, setTestResult] = useState<{ ok: boolean; message: string } | null>(null);

  async function handleTestAI() {
    setTesting(true);
    setTestResult(null);
    try {
      const res = await api.testAI();
      setTestResult({ ok: true, message: `Connected to ${res.model} (response: "${res.reply}")` });
      notify("Gemini API connection verified!", "success");
      await onRefresh();
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Connection test failed.";
      setTestResult({ ok: false, message: msg });
      notify(msg, "error");
    } finally {
      setTesting(false);
    }
  }

  return (
    <div className="max-w-3xl space-y-6 animate-fade-up">
      <header>
        <h1 className="text-3xl sm:text-4xl font-extrabold tracking-tight text-slate-900 dark:text-white">
          Settings & Setup
        </h1>
        <p className="mt-1.5 text-sm text-slate-500 dark:text-slate-400">
          Manage your Google Gemini connection, private local storage, and study shortcuts.
        </p>
      </header>

      {/* AI Connection Card */}
      <section className="surface-card rounded-3xl p-6 sm:p-7 space-y-5">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="flex items-center gap-3.5">
            <div className="p-3 rounded-2xl bg-gradient-to-br from-emerald-500 to-green-600 text-white shadow-lg shadow-emerald-500/25">
              <Sparkles className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-lg font-extrabold text-slate-900 dark:text-white">Google Gemini AI</h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Active model:{" "}
                <span className="font-mono font-semibold px-2 py-0.5 rounded-md bg-slate-100 dark:bg-white/10 text-slate-800 dark:text-slate-200">
                  {health?.gemini_model ?? "gemini-3.5-flash-lite"}
                </span>
              </p>
            </div>
          </div>

          <span
            className={`inline-flex items-center gap-1.5 text-xs font-bold px-3 py-1.5 rounded-full ${
              health?.gemini_configured
                ? "bg-emerald-100 text-emerald-800 dark:bg-emerald-500/20 dark:text-emerald-300"
                : "bg-amber-100 text-amber-900 dark:bg-amber-500/20 dark:text-amber-300"
            }`}
          >
            {health?.gemini_configured ? (
              <>
                <CheckCircle2 className="w-3.5 h-3.5" /> Connected
              </>
            ) : (
              <>
                <XCircle className="w-3.5 h-3.5" /> Key Missing
              </>
            )}
          </span>
        </div>

        <div className="rounded-2xl bg-slate-50/90 dark:bg-white/[0.03] border border-slate-200/80 dark:border-white/[0.07] p-5 text-sm text-slate-700 dark:text-slate-300 space-y-2.5">
          <p className="font-bold text-slate-900 dark:text-white text-xs uppercase tracking-wider">
            Configuration Guide
          </p>
          <ol className="list-decimal list-inside space-y-2 text-xs leading-relaxed">
            <li>
              Get a free API key from{" "}
              <a
                href="https://aistudio.google.com/apikey"
                target="_blank"
                rel="noreferrer"
                className="text-emerald-600 dark:text-emerald-400 hover:underline font-semibold"
              >
                Google AI Studio
              </a>
              .
            </li>
            <li>
              Copy{" "}
              <code className="font-mono px-1.5 py-0.5 rounded bg-slate-200/80 dark:bg-white/10">
                backend/.env.example
              </code>{" "}
              to{" "}
              <code className="font-mono px-1.5 py-0.5 rounded bg-slate-200/80 dark:bg-white/10">
                backend/.env
              </code>
              .
            </li>
            <li>
              Set{" "}
              <code className="font-mono px-1.5 py-0.5 rounded bg-slate-200/80 dark:bg-white/10">
                GEMINI_API_KEY=your_actual_key
              </code>{" "}
              and restart the backend server.
            </li>
          </ol>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <button
            onClick={handleTestAI}
            disabled={testing}
            className="btn-primary px-5 py-2.5 rounded-xl text-sm"
          >
            {testing && <Loader2 className="w-4 h-4 animate-spin" />}
            Test Gemini Connection
          </button>

          {testResult && (
            <span
              className={`text-xs font-semibold px-3 py-1.5 rounded-xl ${
                testResult.ok
                  ? "bg-emerald-50 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300"
                  : "bg-rose-50 text-rose-700 dark:bg-rose-500/15 dark:text-rose-300"
              }`}
            >
              {testResult.message}
            </span>
          )}
        </div>
      </section>

      {/* Local Storage Info */}
      <section className="surface-card rounded-3xl p-6 sm:p-7 space-y-2.5">
        <div className="flex items-center gap-2.5">
          <span className="p-2 rounded-xl bg-emerald-100 dark:bg-emerald-500/20 text-emerald-600 dark:text-emerald-300">
            <HardDrive className="w-4 h-4" />
          </span>
          <h2 className="text-lg font-extrabold text-slate-900 dark:text-white">Local-First Privacy</h2>
        </div>
        <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
          All decks, uploaded files, summaries, flashcards, and spaced-repetition logs stay privately on your computer in{" "}
          <code className="font-mono text-xs px-1.5 py-0.5 rounded bg-slate-100 dark:bg-white/10">
            backend/data/study_assistant.db
          </code>
          . Max upload size:{" "}
          <strong className="font-mono">{health?.max_upload_size_mb ?? 20} MB</strong>.
        </p>
      </section>

      {/* Keyboard Shortcuts */}
      <section className="surface-card rounded-3xl p-6 sm:p-7 space-y-4">
        <div className="flex items-center gap-2.5">
          <span className="p-2 rounded-xl bg-green-100 dark:bg-green-500/20 text-green-600 dark:text-green-300">
            <Keyboard className="w-4 h-4" />
          </span>
          <h2 className="text-lg font-extrabold text-slate-900 dark:text-white">Study Mode Shortcuts</h2>
        </div>
        <div className="grid sm:grid-cols-2 gap-3">
          {[
            { key: "Space", desc: "Flip current flashcard" },
            { key: "H", desc: "Reveal optional hint" },
            { key: "1 – 4", desc: "Rate Again / Hard / Good / Easy" },
            { key: "Esc", desc: "Exit study session" },
          ].map((s) => (
            <div
              key={s.key}
              className="flex items-center justify-between rounded-2xl bg-slate-50/80 dark:bg-white/[0.03] border border-slate-200/70 dark:border-white/[0.07] px-4 py-3"
            >
              <span className="text-slate-600 dark:text-slate-300 text-xs font-medium">{s.desc}</span>
              <kbd className="keycap text-[11px] px-2.5 py-1">{s.key}</kbd>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
