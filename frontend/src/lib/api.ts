import axios from "axios";

const API_BASE = import.meta.env.VITE_API_BASE_URL || "http://127.0.0.1:8000";

const api = axios.create({
  baseURL: API_BASE,
});

export function getApiErrorMessage(error: unknown, fallback: string): string {
  if (axios.isAxiosError(error)) {
    const detail: unknown = error.response?.data?.detail;
    if (typeof detail === "string" && detail.trim()) return detail;
  }
  return fallback;
}

api.interceptors.request.use((config) => {
  const token = typeof window !== "undefined" ? sessionStorage.getItem("adminToken") : null;
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

export async function loginAdmin(username: string, password: string): Promise<{ access_token: string; token_type: string; expires_in: number }> {
  const { data } = await api.post("/admin/login", { username, password });
  return data;
}

export async function logoutAdmin(): Promise<void> {
  const token = typeof window !== "undefined" ? sessionStorage.getItem("adminToken") : null;
  try {
    if (token) await api.post("/admin/logout");
  } finally {
    if (typeof window !== "undefined") {
      sessionStorage.removeItem("adminToken");
      sessionStorage.removeItem("adminAuth");
    }
  }
}

export interface DetectionResult {
  review: string;
  prediction: string;
  dataset_label: "CG" | "OR";
  dataset_label_meaning: string;
  fake_probability: number;
  genuine_probability: number;
  explanations: string[];
  heuristic_explanations?: string[];
  model_explanation?: {
    available: boolean;
    method?: string;
    toward_cg?: { term: string; raw_margin_contribution: number }[];
    toward_or?: { term: string; raw_margin_contribution: number }[];
    note?: string;
    reason?: string;
  };
  authenticity: "Likely Genuine" | "Suspicious" | "Likely Fake";
  risk_score: number;
  confidence_percentage: number;
  sentiment: "Positive" | "Negative" | "Neutral";
  sentiment_score: number;
  duplicate_similarity: number;
  classifier?: string;
  model_version?: string;
  batch_id?: string | null;
  category?: string;
  interpretation_note: string;
}

export interface CsvAnalysisResult {
  batch_id: string;
  total_reviews: number;
  fake_reviews: number;
  genuine_reviews: number;
  fake_percentage: number;
  authenticity_counts: Record<string, number>;
  sentiment_counts: Record<string, number>;
  results: DetectionResult[];
}

export interface ReviewLog {
  id: number;
  review_text: string;
  prediction: string;
  fake_probability: number;
  category: string;
  authenticity?: string;
  risk_score?: number;
  confidence_percentage?: number;
  sentiment?: string;
  sentiment_score?: number;
  duplicate_similarity?: number;
  classifier?: string | null;
  model_version?: string | null;
  batch_id?: string | null;
  created_at?: string | null;
}

export async function detectReview(review: string, category = "General"): Promise<DetectionResult> {
  const { data } = await api.post("/detect-review", { review, category });
  return data;
}

export async function analyzeCsv(file: File): Promise<CsvAnalysisResult> {
  const formData = new FormData();
  formData.append("file", file);
  const { data } = await api.post("/analyze-csv", formData, {
    headers: { "Content-Type": "multipart/form-data" },
  });
  return data;
}

export interface ReviewLogFilters {
  search?: string;
  dataset_label?: "CG" | "OR";
  category?: string;
  authenticity?: string;
  sentiment?: "Positive" | "Negative" | "Neutral";
  start_date?: string;
  end_date?: string;
}

export async function getReviewLogs(limit = 50, offset = 0, filters: ReviewLogFilters = {}): Promise<ReviewLog[]> {
  const { data } = await api.get("/review-logs", { params: { limit, offset, ...filters } });
  return data;
}

export interface BatchHistoryEntry {
  batch_id: string;
  total_reviews: number;
  created_at: string | null;
  classifier: string | null;
  model_version: string | null;
}

export async function getBatchHistory(limit = 50, offset = 0): Promise<BatchHistoryEntry[]> {
  const { data } = await api.get("/batch-history", { params: { limit, offset } });
  return data;
}

export interface AnalyticsSummary {
  total: number;
  computer_generated: number;
  original_review: number;
  cg_rate_percentage: number;
  average_risk_score: number;
  authenticity_counts: Record<string, number>;
  sentiment_counts: Record<string, number>;
  risk_distribution: { range: string; count: number }[];
  daily_trends: { date: string; total: number; computer_generated: number; original_review: number }[];
}

export async function getAnalyticsSummary(): Promise<AnalyticsSummary> {
  const { data } = await api.get("/analytics/summary");
  return data;
}

export interface ModelComparison {
  dataset: string;
  split_method: string;
  label_mapping: { CG: number; OR: number };
  test_rows: number;
  selected_classifier: string;
  selection_basis: string;
  models: { classifier: string; test_metrics: Record<string, unknown> }[];
}

export async function getModelComparison(): Promise<ModelComparison> {
  const { data } = await api.get("/model-comparison");
  return data;
}

export interface CategoryFakeCount {
  category: string;
  count: number;
}

export async function getFakeReviewCategories(): Promise<CategoryFakeCount[]> {
  const { data } = await api.get("/fake-review-categories");
  return data;
}
