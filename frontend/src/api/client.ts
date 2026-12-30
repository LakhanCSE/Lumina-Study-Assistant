import type {
  DashboardStats,
  Deck,
  Difficulty,
  Flashcard,
  HealthStatus,
  ReviewResponse,
  StudyDocument,
  StudyDocumentDetail,
  Summary,
} from "../types";

const API_BASE = (import.meta.env.VITE_API_BASE_URL ?? "").replace(/\/+$/, "");

export class ApiError extends Error {
  status: number;
  constructor(message: string, status: number) {
    super(message);
    this.name = "ApiError";
    this.status = status;
  }
}

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(`${API_BASE}${path}`, {
    ...init,
    headers:
      init?.body instanceof FormData
        ? init.headers
        : {
            "Content-Type": "application/json",
            ...init?.headers,
          },
  });

  if (res.status === 204) {
    return undefined as T;
  }

  let data: unknown = null;
  const contentType = res.headers.get("content-type") || "";
  if (contentType.includes("application/json")) {
    data = await res.json();
  } else {
    const text = await res.text();
    data = text ? { detail: text } : null;
  }

  if (!res.ok) {
    const detail =
      data && typeof data === "object" && "detail" in data
        ? String((data as { detail: unknown }).detail)
        : `Request failed with status ${res.status}`;
    throw new ApiError(detail, res.status);
  }

  return data as T;
}

export const api = {
  // System
  getHealth: () => request<HealthStatus>("/api/health"),
  testAI: () => request<{ ok: boolean; model: string; reply: string }>("/api/settings/test-ai", { method: "POST" }),
  getDashboardStats: () => request<DashboardStats>("/api/dashboard/stats"),

  // Decks
  listDecks: () => request<Deck[]>("/api/decks"),
  getDeck: (id: number) => request<Deck>(`/api/decks/${id}`),
  createDeck: (payload: { title: string; description: string; subject: string; color: string }) =>
    request<Deck>("/api/decks", { method: "POST", body: JSON.stringify(payload) }),
  updateDeck: (
    id: number,
    payload: Partial<{ title: string; description: string; subject: string; color: string }>
  ) => request<Deck>(`/api/decks/${id}`, { method: "PATCH", body: JSON.stringify(payload) }),
  deleteDeck: (id: number) => request<void>(`/api/decks/${id}`, { method: "DELETE" }),
  seedSampleDeck: () => request<Deck>("/api/decks/sample", { method: "POST" }),

  // Documents
  listDocuments: (deckId: number) => request<StudyDocument[]>(`/api/decks/${deckId}/documents`),
  getDocument: (id: number) => request<StudyDocumentDetail>(`/api/documents/${id}`),
  uploadDocument: (deckId: number, file: File, title?: string) => {
    const form = new FormData();
    form.append("file", file);
    if (title?.trim()) form.append("title", title.trim());
    return request<StudyDocument>(`/api/decks/${deckId}/documents/upload`, {
      method: "POST",
      body: form,
    });
  },
  pasteNotes: (deckId: number, payload: { title: string; content: string }) =>
    request<StudyDocument>(`/api/decks/${deckId}/documents/paste`, {
      method: "POST",
      body: JSON.stringify(payload),
    }),
  deleteDocument: (id: number) => request<void>(`/api/documents/${id}`, { method: "DELETE" }),

  // Summaries
  listSummaries: (deckId: number) => request<Summary[]>(`/api/decks/${deckId}/summaries`),
  deleteSummary: (id: number) => request<void>(`/api/summaries/${id}`, { method: "DELETE" }),

  // AI Generation
  generateSummary: (documentId: number, depth: "concise" | "standard" | "detailed" = "standard") =>
    request<Summary>(`/api/documents/${documentId}/generate-summary`, {
      method: "POST",
      body: JSON.stringify({ depth }),
    }),
  generateFlashcards: (
    documentId: number,
    payload: { count: number; difficulty: "mixed" | Difficulty; focus?: string }
  ) =>
    request<Flashcard[]>(`/api/documents/${documentId}/generate-flashcards`, {
      method: "POST",
      body: JSON.stringify({ count: payload.count, difficulty: payload.difficulty, focus: payload.focus ?? "" }),
    }),

  // Flashcards
  listFlashcards: (deckId: number, params?: { difficulty?: string; q?: string }) => {
    const search = new URLSearchParams();
    if (params?.difficulty) search.set("difficulty", params.difficulty);
    if (params?.q) search.set("q", params.q);
    const qs = search.toString();
    return request<Flashcard[]>(`/api/decks/${deckId}/flashcards${qs ? `?${qs}` : ""}`);
  },
  createFlashcard: (
    deckId: number,
    payload: { front: string; back: string; hint?: string; difficulty?: Difficulty; tags?: string[]; document_id?: number | null }
  ) =>
    request<Flashcard>(`/api/decks/${deckId}/flashcards`, {
      method: "POST",
      body: JSON.stringify(payload),
    }),
  updateFlashcard: (
    id: number,
    payload: Partial<{ front: string; back: string; hint: string; difficulty: Difficulty; tags: string[] }>
  ) => request<Flashcard>(`/api/flashcards/${id}`, { method: "PATCH", body: JSON.stringify(payload) }),
  resetFlashcard: (id: number) => request<Flashcard>(`/api/flashcards/${id}/reset`, { method: "POST" }),
  deleteFlashcard: (id: number) => request<void>(`/api/flashcards/${id}`, { method: "DELETE" }),

  // Review
  getDueCards: (deckId?: number, cram = false) => {
    const search = new URLSearchParams();
    if (deckId !== undefined) search.set("deck_id", String(deckId));
    if (cram) search.set("cram", "true");
    const qs = search.toString();
    return request<Flashcard[]>(`/api/review/due${qs ? `?${qs}` : ""}`);
  },
  submitReview: (cardId: number, rating: 1 | 2 | 3 | 4) =>
    request<ReviewResponse>(`/api/review/${cardId}`, {
      method: "POST",
      body: JSON.stringify({ rating }),
    }),

  exportCsvUrl: (deckId: number) => `${API_BASE}/api/decks/${deckId}/export-csv`,
};
