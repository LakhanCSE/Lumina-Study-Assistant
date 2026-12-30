import { useCallback, useEffect, useState } from "react";
import { BrowserRouter, Route, Routes } from "react-router-dom";
import { api } from "./api/client";
import { Layout } from "./components/Layout";
import { ToastProvider } from "./components/Toast";
import { Dashboard } from "./pages/Dashboard";
import { DeckDetail } from "./pages/DeckDetail";
import { Settings } from "./pages/Settings";
import { StudySession } from "./pages/StudySession";
import type { DashboardStats, Deck, HealthStatus } from "./types";

function AppShell() {
  const [decks, setDecks] = useState<Deck[]>([]);
  const [stats, setStats] = useState<DashboardStats | null>(null);
  const [health, setHealth] = useState<HealthStatus | null>(null);
  const [loading, setLoading] = useState(true);

  const refreshGlobal = useCallback(async () => {
    try {
      const [d, s, h] = await Promise.all([
        api.listDecks(),
        api.getDashboardStats(),
        api.getHealth(),
      ]);
      setDecks(d);
      setStats(s);
      setHealth(h);
    } catch {
      // Initial backend check may retry when user acts
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void refreshGlobal();
  }, [refreshGlobal]);

  return (
    <Layout
      dueCount={stats?.due_cards ?? 0}
      geminiConfigured={health?.gemini_configured ?? false}
    >
      <Routes>
        <Route
          path="/"
          element={
            <Dashboard
              decks={decks}
              stats={stats}
              loading={loading}
              onRefresh={refreshGlobal}
            />
          }
        />
        <Route
          path="/decks/:id"
          element={
            <DeckDetail
              geminiConfigured={health?.gemini_configured ?? false}
              onRefreshGlobal={refreshGlobal}
            />
          }
        />
        <Route path="/study" element={<StudySession onRefreshGlobal={refreshGlobal} />} />
        <Route path="/study/:deckId" element={<StudySession onRefreshGlobal={refreshGlobal} />} />
        <Route
          path="/settings"
          element={<Settings health={health} onRefresh={refreshGlobal} />}
        />
      </Routes>
    </Layout>
  );
}

export default function App() {
  return (
    <BrowserRouter>
      <ToastProvider>
        <AppShell />
      </ToastProvider>
    </BrowserRouter>
  );
}
