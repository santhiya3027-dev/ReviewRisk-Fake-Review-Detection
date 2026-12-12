import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { CsvAnalysisResult, DetectionResult } from "@/lib/api";
import DetectPage from "@/pages/DetectPage";
import CsvAnalyzerPage from "@/pages/CsvAnalyzerPage";
import { ResultDisplay } from "@/components/ResultDisplay";

const { detectReviewMock, analyzeCsvMock, toastErrorMock } = vi.hoisted(() => ({
  detectReviewMock: vi.fn(), analyzeCsvMock: vi.fn(), toastErrorMock: vi.fn(),
}));
vi.mock("@/lib/api", async (importOriginal) => ({
  ...await importOriginal<typeof import("@/lib/api")>(),
  detectReview: detectReviewMock,
  analyzeCsv: analyzeCsvMock,
}));
vi.mock("sonner", () => ({ toast: { error: toastErrorMock } }));

const response: DetectionResult = {
  review: "A well-made item that works as expected.",
  prediction: "Genuine Review",
  dataset_label: "OR",
  dataset_label_meaning: "Original Review",
  fake_probability: 0.22,
  genuine_probability: 0.78,
  authenticity: "Likely Genuine",
  risk_score: 22,
  confidence_percentage: 78,
  sentiment: "Positive",
  sentiment_score: 0.61,
  duplicate_similarity: 0,
  explanations: ["The model favors the dataset's original-review class."],
  interpretation_note: "CG and OR describe the training corpus.",
};

describe("individual review analysis display", () => {
  beforeEach(() => {
    detectReviewMock.mockReset().mockResolvedValue(response);
    analyzeCsvMock.mockReset();
    toastErrorMock.mockReset();
  });

  it("distinguishes raw Linear SVM term contributions from heuristic observations", () => {
    render(<ResultDisplay result={{ ...response, classifier: "tfidf_linear_svm_calibrated", model_explanation: {
      available: true,
      method: "mean per-feature raw margins across fitted calibration folds",
      toward_cg: [{ term: "sturdy", raw_margin_contribution: -0.0537 }],
      toward_or: [{ term: "works", raw_margin_contribution: 0.1036 }],
      note: "Directional raw SVM margin contributions; these are not calibrated probabilities or causal explanations.",
    } }} />);
    expect(screen.getByText("Linear SVM term contributions")).toBeTruthy();
    expect(screen.getByText(/sturdy: -0.0537 raw margin/)).toBeTruthy();
    expect(screen.getByText(/works: \+0.1036 raw margin/)).toBeTruthy();
    expect(screen.getByText(/Heuristic observations/)).toBeTruthy();
    expect(screen.getByText(/not calibrated probabilities/)).toBeTruthy();
  });

  it("submits a review and renders separate class, risk, confidence and sentiment outputs", async () => {
    render(<MemoryRouter><DetectPage /></MemoryRouter>);
    fireEvent.change(screen.getByPlaceholderText("Paste a product review here..."), {
      target: { value: response.review },
    });
    fireEvent.click(screen.getByRole("button", { name: /Analyze Review/i }));

    await waitFor(() => expect(detectReviewMock).toHaveBeenCalledWith(response.review, "General"));
    expect(await screen.findByText("Likely Genuine")).toBeTruthy();
    expect(screen.getByText(/Risk score \(CG probability\)/)).toBeTruthy();
    expect(screen.getByText(/Model confidence:/)).toBeTruthy();
    expect(screen.getByText(/Sentiment:/)).toBeTruthy();
    expect(screen.getByText("CG and OR describe the training corpus.")).toBeTruthy();
  });

  it("rejects blank reviews before sending an API request", async () => {
    render(<MemoryRouter><DetectPage /></MemoryRouter>);
    fireEvent.click(screen.getByRole("button", { name: /Analyze Review/i }));

    expect(detectReviewMock).not.toHaveBeenCalled();
    expect(toastErrorMock).toHaveBeenCalledWith("Please enter a review to analyze.");
  });

  it("shows backend validation details when review analysis fails", async () => {
    detectReviewMock.mockRejectedValue({
      isAxiosError: true,
      response: { data: { detail: "Review text cannot be blank." } },
    });
    render(<MemoryRouter><DetectPage /></MemoryRouter>);
    fireEvent.change(screen.getByPlaceholderText("Paste a product review here..."), {
      target: { value: "A short synthetic test review." },
    });
    fireEvent.click(screen.getByRole("button", { name: /Analyze Review/i }));

    await waitFor(() => expect(toastErrorMock).toHaveBeenCalledWith("Review text cannot be blank."));
  });

  it("uploads a CSV and offers a full batch report", async () => {
    const batch: CsvAnalysisResult = {
      batch_id: "test-batch-1", total_reviews: 1, fake_reviews: 0, genuine_reviews: 1, fake_percentage: 0,
      authenticity_counts: { "Likely Genuine": 1, Suspicious: 0, "Likely Fake": 0 },
      sentiment_counts: { Positive: 1, Negative: 0, Neutral: 0 },
      results: [response],
    };
    analyzeCsvMock.mockResolvedValue(batch);
    render(<MemoryRouter><CsvAnalyzerPage /></MemoryRouter>);
    const input = document.querySelector('input[type="file"]');
    if (!input) throw new Error("CSV file input was not rendered");
    const file = new File(["text\nA well-made item"], "sample.csv", { type: "text/csv" });
    fireEvent.change(input, { target: { files: [file] } });

    expect(await screen.findByText("Download detailed CSV report")).toBeTruthy();
    expect(screen.getByText(/Batch test-batch-1/)).toBeTruthy();
    expect(analyzeCsvMock).toHaveBeenCalledWith(file);
  });

  it("shows backend CSV validation details instead of a generic upload error", async () => {
    analyzeCsvMock.mockRejectedValue({
      isAxiosError: true,
      response: { data: { detail: "CSV exceeds the 10 MB limit." } },
    });
    render(<MemoryRouter><CsvAnalyzerPage /></MemoryRouter>);
    const input = document.querySelector('input[type="file"]');
    if (!input) throw new Error("CSV file input was not rendered");
    const file = new File(["text\nreview"], "large.csv", { type: "text/csv" });
    fireEvent.change(input, { target: { files: [file] } });

    await waitFor(() => expect(toastErrorMock).toHaveBeenCalledWith("CSV exceeds the 10 MB limit."));
  });
});
