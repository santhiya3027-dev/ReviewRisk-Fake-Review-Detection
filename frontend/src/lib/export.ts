import type { DetectionResult, ReviewLog } from "./api";

export const csvCell = (value: unknown) => {
  let text = String(value ?? "");
  // Quoting alone does not prevent spreadsheet formula execution on open.
  let start = 0;
  while (start < text.length && text.charCodeAt(start) <= 0x20) start++;
  if (text.charCodeAt(start) === 0xfeff) start++;
  if ("=+-@".includes(text[start] ?? "")) text = `'${text}`;
  return `"${text.replace(/"/g, '""')}"`;
};

export function exportAnalysisResults(results: DetectionResult[], filename = "reviewrisk-analysis.csv") {
  const headers = ["Review", "Dataset Label", "Authenticity", "Computer Generated Probability", "Original Review Probability", "Risk Score", "Confidence Percentage", "Sentiment", "Sentiment Score", "Classifier", "Model Version", "Batch ID", "Exact Duplicate Match", "Explanations"];
  const rows = results.map((r) => [r.review, r.dataset_label, r.authenticity,
    (r.fake_probability * 100).toFixed(2), (r.genuine_probability * 100).toFixed(2),
    r.risk_score, r.confidence_percentage, r.sentiment, r.sentiment_score, r.classifier, r.model_version, r.batch_id, r.duplicate_similarity === 1,
    r.explanations.join(" | ")]);
  downloadBlob([headers, ...rows].map((row) => row.map(csvCell).join(",")).join("\r\n"), filename, "text/csv;charset=utf-8");
}

export function exportLogsToCSV(logs: ReviewLog[], filename = "review-logs.csv") {
  const headers = ["ID", "Review Text", "Prediction", "CG Probability", "Risk Score", "Confidence", "Sentiment", "Classifier", "Model Version", "Batch ID", "Exact Duplicate Match", "Created At"];
  const rows = logs.map((l) => [l.id, l.review_text, l.prediction,
    `${(l.fake_probability * 100).toFixed(1)}%`, l.risk_score ?? "",
    l.confidence_percentage ?? "", l.sentiment ?? "", l.classifier ?? "", l.model_version ?? "", l.batch_id ?? "", l.duplicate_similarity === 1, l.created_at ?? ""]);
  downloadBlob([headers, ...rows].map((row) => row.map(csvCell).join(",")).join("\r\n"), filename, "text/csv;charset=utf-8");
}

export function exportDashboardToCSV(stats: { total: number; fake: number; genuine: number; fakeRate: string }) {
  const rows = [["Metric", "Value"], ["Total Reviews", stats.total], ["Computer Generated", stats.fake],
    ["Original Review", stats.genuine], ["Computer Generated Probability Rate", stats.fakeRate]];
  downloadBlob(rows.map((row) => row.map(csvCell).join(",")).join("\r\n"), "dashboard-analytics.csv", "text/csv;charset=utf-8");
}

export function exportToPDF() {
  window.print();
}

function downloadBlob(content: string, filename: string, type: string) {
  const blob = new Blob([content], { type });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  window.setTimeout(() => URL.revokeObjectURL(url), 0);
}
