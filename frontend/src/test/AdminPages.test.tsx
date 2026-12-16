import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";
import AdminDashboard from "@/pages/AdminDashboard";
import AdminLogsPage from "@/pages/AdminLogsPage";

const { summaryMock, categoriesMock, logsMock, comparisonMock } = vi.hoisted(() => ({
  summaryMock: vi.fn(), categoriesMock: vi.fn(), logsMock: vi.fn(), comparisonMock: vi.fn(),
}));

vi.mock("@/lib/api", () => ({
  getAnalyticsSummary: summaryMock,
  getFakeReviewCategories: categoriesMock,
  getReviewLogs: logsMock,
  getModelComparison: comparisonMock,
}));
vi.mock("@/lib/export", () => ({
  exportDashboardToCSV: vi.fn(), exportToPDF: vi.fn(),
  exportLogsToCSV: vi.fn(),
}));

describe("admin dashboard and history", () => {
  beforeEach(() => {
    summaryMock.mockReset().mockResolvedValue({
      total: 2, computer_generated: 1, original_review: 1, cg_rate_percentage: 50,
      average_risk_score: 48.5,
      authenticity_counts: { "Likely Genuine": 1, Suspicious: 0, "Likely Fake": 1 },
      sentiment_counts: { Positive: 1, Neutral: 0, Negative: 1 },
      risk_distribution: [{ range: "40-50%", count: 2 }],
      daily_trends: Array.from({ length: 30 }, (_, i) => ({
        date: `2026-12-${String(i + 1).padStart(2, "0")}`, total: i === 29 ? 2 : 0,
        computer_generated: i === 29 ? 1 : 0, original_review: i === 29 ? 1 : 0,
      })),
    });
    categoriesMock.mockResolvedValue([{ category: "General", count: 1 }]);
    comparisonMock.mockResolvedValue({
      dataset: "Salminen product review corpus", split_method: "grouped split", label_mapping: { CG: 0, OR: 1 },
      test_rows: 2, selected_classifier: "tfidf_linear_svm_calibrated", selection_basis: "validation only",
      models: [{ classifier: "tfidf_linear_svm_calibrated", test_metrics: {
        accuracy: 0.95, balanced_accuracy: 0.95, f1_macro: 0.95, brier_score_cg: 0.04,
      } }],
    });
    logsMock.mockReset().mockResolvedValue([{
      id: 7, review_text: "A charger review from the current history.", prediction: "Genuine Review",
      fake_probability: 0.2, category: "Electronics", authenticity: "Likely Genuine",
      risk_score: 20, confidence_percentage: 80, sentiment: "Positive", sentiment_score: 0.6,
      duplicate_similarity: 0, classifier: "tfidf_linear_svm_calibrated", batch_id: null,
      created_at: "2026-12-10T10:00:00",
    }]);
  });

  it("renders database-backed dashboard aggregates", async () => {
    render(<MemoryRouter><AdminDashboard /></MemoryRouter>);
    expect(await screen.findByText("Analyzed Reviews")).toBeTruthy();
    expect(screen.getByText("Average CG Risk")).toBeTruthy();
    expect(screen.getByText("48.5%")).toBeTruthy();
    expect(screen.getByText("Sentiment distribution")).toBeTruthy();
    expect(screen.getByText("Daily analysis history · last 30 days")).toBeTruthy();
    expect(screen.getByText("Model comparison · held-out Salminen test set")).toBeTruthy();
    expect(screen.getAllByText("0.9500")).toHaveLength(3);
    expect(screen.getByText("Recent activity")).toBeTruthy();
    expect(await screen.findByText("A charger review from the current history.")).toBeTruthy();
  });

  it("renders history and sends search and date filters to the API", async () => {
    render(<MemoryRouter><AdminLogsPage /></MemoryRouter>);
    expect(await screen.findByText("A charger review from the current history.")).toBeTruthy();

    fireEvent.change(screen.getByPlaceholderText("Search reviews..."), { target: { value: "charger" } });
    await waitFor(() => expect(logsMock).toHaveBeenLastCalledWith(
      50, 0, expect.objectContaining({ search: "charger" }),
    ), { timeout: 1500 });

    fireEvent.change(screen.getByLabelText("Start date"), { target: { value: "2026-12-01" } });
    await waitFor(() => expect(logsMock).toHaveBeenLastCalledWith(
      50, 0, expect.objectContaining({ search: "charger", start_date: "2026-12-01" }),
    ), { timeout: 1500 });
  });
});
