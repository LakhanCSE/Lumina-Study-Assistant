export interface Deck {
  id: number;
  title: string;
  description: string;
  subject: string;
  color: string;
  created_at: string;
  updated_at: string;
  document_count: number;
  summary_count: number;
  card_count: number;
  due_count: number;
  mastered_count: number;
  mastery_percent: number;
}

export interface StudyDocument {
  id: number;
  deck_id: number;
  title: string;
  source_type: "pdf" | "docx" | "txt" | "md" | "paste" | string;
  original_filename: string | null;
  file_size_bytes: number;
  word_count: number;
  page_count: number | null;
  preview_text: string;
  created_at: string;
}

export interface StudyDocumentDetail extends StudyDocument {
  extracted_text: string;
}

export interface KeyConcept {
  term: string;
  explanation: string;
  importance: "high" | "medium" | "low";
}

export interface GlossaryItem {
  term: string;
  definition: string;
}

export interface Summary {
  id: number;
  deck_id: number;
  document_id: number;
  title: string;
  tldr: string;
  key_concepts: KeyConcept[];
  bullet_points: string[];
  glossary: GlossaryItem[];
  exam_tips: string[];
  model_name: string;
  created_at: string;
}

export type Difficulty = "easy" | "medium" | "hard";

export interface Flashcard {
  id: number;
  deck_id: number;
  document_id: number | null;
  front: string;
  back: string;
  hint: string;
  difficulty: Difficulty;
  tags: string[];
  repetitions: number;
  interval_days: number;
  ease_factor: number;
  lapses: number;
  due_at: string;
  last_reviewed_at: string | null;
  is_due: boolean;
  is_mastered: boolean;
  next_intervals: Record<string, string>;
  created_at: string;
  updated_at: string;
}

export interface ReviewResponse {
  flashcard: Flashcard;
  rating: 1 | 2 | 3 | 4;
  display_interval: string;
  remaining_due: number;
}

export interface DailyActivityPoint {
  date: string;
  label: string;
  count: number;
}

export interface DashboardStats {
  total_decks: number;
  total_documents: number;
  total_cards: number;
  due_cards: number;
  mastered_cards: number;
  mastery_percent: number;
  reviewed_today: number;
  streak_days: number;
  retention_rate: number;
  activity_last_7_days: DailyActivityPoint[];
}

export interface HealthStatus {
  status: string;
  app_name: string;
  gemini_configured: boolean;
  gemini_model: string;
  max_upload_size_mb: number;
  database_ready: boolean;
}
