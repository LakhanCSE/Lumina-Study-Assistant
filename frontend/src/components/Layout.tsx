import type { ReactNode } from "react";
import { Link, useLocation } from "react-router-dom";
import {
  Brain,
  LayoutDashboard,
  Moon,
  Settings,
  Sparkles,
  Sun,
} from "lucide-react";
import { useTheme } from "../hooks/useTheme";

interface LayoutProps {
  dueCount: number;
  geminiConfigured: boolean;
  children: ReactNode;
}

export function Layout({ dueCount, geminiConfigured, children }: LayoutProps) {
  const { pathname } = useLocation();
  const { dark, toggleTheme } = useTheme();

  const navItems = [
    {
      to: "/",
      label: "Dashboard",
      icon: LayoutDashboard,
      active: pathname === "/" || pathname.startsWith("/decks/"),
    },
    {
      to: "/study",
      label: "Study Due",
      icon: Brain,
      active: pathname.startsWith("/study"),
      badge: dueCount > 0 ? dueCount : undefined,
    },
    {
      to: "/settings",
      label: "Settings",
      icon: Settings,
      active: pathname === "/settings",
    },
  ];

  return (
    <div className="min-h-screen flex flex-col lg:flex-row relative ambient-bg">
      {/* Decorative soft aurora orbs */}
      <div className="pointer-events-none fixed inset-0 -z-10 overflow-hidden">
        <div className="absolute -top-24 -left-24 w-96 h-96 rounded-full bg-emerald-400/15 dark:bg-emerald-600/12 blur-3xl" />
        <div className="absolute top-1/3 -right-32 w-[28rem] h-[28rem] rounded-full bg-green-400/12 dark:bg-green-600/10 blur-3xl" />
        <div className="absolute -bottom-32 left-1/3 w-96 h-96 rounded-full bg-emerald-400/10 dark:bg-emerald-600/8 blur-3xl" />
      </div>

      {/* Sidebar */}
      <aside className="lg:w-[272px] lg:shrink-0 border-b lg:border-b-0 lg:border-r border-slate-200/70 dark:border-white/[0.07] bg-white/75 dark:bg-[#0B140F]/80 backdrop-blur-xl lg:sticky lg:top-0 lg:h-screen flex flex-col z-20">
        {/* Brand */}
        <div className="px-5 py-5 flex items-center justify-between">
          <Link to="/" className="flex items-center gap-3 group">
            <div className="relative w-10 h-10 rounded-2xl bg-gradient-to-br from-emerald-500 via-emerald-600 to-green-600 flex items-center justify-center text-white shadow-lg shadow-emerald-500/30 ring-1 ring-white/25 group-hover:scale-105 transition-transform">
              <Sparkles className="w-5 h-5" />
            </div>
            <div>
              <div className="font-display font-extrabold text-[17px] tracking-tight text-slate-900 dark:text-white leading-none flex items-center gap-1.5">
                Lumina
                <span className="text-[10px] font-mono font-bold uppercase px-1.5 py-0.5 rounded-md bg-emerald-100 text-emerald-700 dark:bg-emerald-500/20 dark:text-emerald-300">
                  AI
                </span>
              </div>
              <div className="text-[11px] font-medium text-slate-500 dark:text-slate-400 mt-1">
                Smart Study Studio
              </div>
            </div>
          </Link>

          <button
            onClick={toggleTheme}
            className="lg:hidden p-2 rounded-xl text-slate-500 hover:bg-slate-100 dark:hover:bg-white/10 transition"
            aria-label="Toggle dark mode"
          >
            {dark ? <Sun className="w-4 h-4 text-amber-400" /> : <Moon className="w-4 h-4 text-emerald-600" />}
          </button>
        </div>

        {/* Navigation */}
        <div className="px-3 hidden lg:block">
          <div className="px-3 pb-2 text-[10px] font-bold uppercase tracking-[0.14em] text-slate-400 dark:text-slate-500">
            Workspace
          </div>
        </div>
        <nav className="px-3 pb-3 lg:pb-0 flex lg:flex-col gap-1.5 overflow-x-auto lg:flex-1">
          {navItems.map((item) => {
            const Icon = item.icon;
            return (
              <Link
                key={item.to}
                to={item.to}
                className={`group relative flex items-center justify-between gap-3 px-3.5 py-2.5 rounded-xl text-sm font-semibold transition-all duration-200 whitespace-nowrap ${
                  item.active
                    ? "bg-gradient-to-r from-emerald-600/12 via-green-600/8 to-transparent text-emerald-700 dark:from-emerald-500/20 dark:via-green-500/10 dark:to-transparent dark:text-emerald-200 ring-1 ring-emerald-500/20 dark:ring-emerald-400/25 shadow-xs"
                    : "text-slate-600 dark:text-slate-400 hover:bg-slate-900/[0.04] dark:hover:bg-white/[0.05] hover:text-slate-900 dark:hover:text-white"
                }`}
              >
                {item.active && (
                  <span className="hidden lg:block absolute left-0 top-2 bottom-2 w-1 rounded-r-full bg-gradient-to-b from-emerald-500 to-green-500" />
                )}
                <span className="flex items-center gap-2.5">
                  <span
                    className={`p-1.5 rounded-lg transition-colors ${
                      item.active
                        ? "bg-emerald-600 text-white shadow-sm shadow-emerald-500/30"
                        : "bg-slate-100 dark:bg-white/[0.06] text-slate-500 dark:text-slate-400 group-hover:text-slate-800 dark:group-hover:text-white"
                    }`}
                  >
                    <Icon className="w-3.5 h-3.5" />
                  </span>
                  {item.label}
                </span>
                {item.badge !== undefined && (
                  <span className="text-[11px] font-mono font-bold px-2 py-0.5 rounded-full bg-gradient-to-r from-emerald-600 to-green-600 text-white shadow-sm shadow-emerald-500/30 tabular-nums">
                    {item.badge}
                  </span>
                )}
              </Link>
            );
          })}
        </nav>

        {/* Footer Controls */}
        <div className="hidden lg:block p-4 space-y-3 border-t border-slate-200/70 dark:border-white/[0.06]">
          <Link
            to="/settings"
            className={`group flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-xs font-semibold border transition-all ${
              geminiConfigured
                ? "bg-emerald-50/80 border-emerald-200/90 text-emerald-800 hover:bg-emerald-100/70 dark:bg-emerald-500/10 dark:border-emerald-500/25 dark:text-emerald-300"
                : "bg-amber-50/90 border-amber-200/90 text-amber-900 hover:bg-amber-100/70 dark:bg-amber-500/10 dark:border-amber-500/25 dark:text-amber-300"
            }`}
          >
            <span className="relative flex h-2.5 w-2.5 shrink-0">
              <span
                className={`animate-ping absolute inline-flex h-full w-full rounded-full opacity-75 ${
                  geminiConfigured ? "bg-emerald-400" : "bg-amber-400"
                }`}
              />
              <span
                className={`relative inline-flex rounded-full h-2.5 w-2.5 ${
                  geminiConfigured ? "bg-emerald-500" : "bg-amber-500"
                }`}
              />
            </span>
            <div className="min-w-0">
              <div className="truncate">{geminiConfigured ? "Gemini AI Active" : "Setup Required"}</div>
              <div className="text-[10px] font-normal opacity-75 truncate">
                {geminiConfigured ? "Click to manage model" : "Add Gemini API key"}
              </div>
            </div>
          </Link>

          {/* Segmented Theme Switch */}
          <div className="p-1 rounded-xl bg-slate-100/90 dark:bg-white/[0.06] grid grid-cols-2 gap-1">
            <button
              onClick={() => dark && toggleTheme()}
              className={`flex items-center justify-center gap-1.5 py-1.5 rounded-lg text-xs font-semibold transition-all ${
                !dark
                  ? "bg-white text-slate-900 shadow-xs"
                  : "text-slate-400 hover:text-white"
              }`}
            >
              <Sun className="w-3.5 h-3.5 text-amber-500" />
              Light
            </button>
            <button
              onClick={() => !dark && toggleTheme()}
              className={`flex items-center justify-center gap-1.5 py-1.5 rounded-lg text-xs font-semibold transition-all ${
                dark
                  ? "bg-[#16271E] text-white shadow-xs ring-1 ring-white/10"
                  : "text-slate-500 hover:text-slate-800"
              }`}
            >
              <Moon className="w-3.5 h-3.5 text-emerald-400" />
              Dark
            </button>
          </div>
        </div>
      </aside>

      {/* Main Content */}
      <main className="flex-1 min-w-0">
        <div className="max-w-6xl mx-auto px-4 sm:px-8 py-6 sm:py-9">{children}</div>
      </main>
    </div>
  );
}
