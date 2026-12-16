import { useRef, useState } from "react";
import type { DragEvent, KeyboardEvent } from "react";
import { FileSpreadsheet, FileText, Loader2, UploadCloud } from "lucide-react";
import { PublicNavbar } from "@/components/PublicNavbar";
import { PageHeader } from "@/components/shared/PageHeader";
import { CsvResults } from "@/features/csv-analysis/CsvResults";
import { analyzeCsv, getApiErrorMessage, type CsvAnalysisResult } from "@/lib/api";
import { toast } from "sonner";

const MAX_CSV_BYTES = 10 * 1024 * 1024;

export default function CsvAnalyzerPage() {
  const [result, setResult] = useState<CsvAnalysisResult | null>(null);
  const [loading, setLoading] = useState(false);
  const [fileName, setFileName] = useState("");
  const [errorMessage, setErrorMessage] = useState("");
  const [dragActive, setDragActive] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

  const processFile = async (file?: File) => {
    if (!file) return;
    setFileName(file.name);
    setResult(null);
    setErrorMessage("");
    if (!file.name.toLocaleLowerCase().endsWith(".csv")) {
      const message = "Choose a CSV file with a .csv extension.";
      setErrorMessage(message);
      toast.error(message);
      if (fileRef.current) fileRef.current.value = "";
      return;
    }
    if (file.size > MAX_CSV_BYTES) {
      const message = "CSV exceeds the 10 MB limit.";
      setErrorMessage(message);
      toast.error(message);
      if (fileRef.current) fileRef.current.value = "";
      return;
    }

    setLoading(true);
    try {
      setResult(await analyzeCsv(file));
    } catch (error) {
      const message = getApiErrorMessage(error, "Failed to analyze CSV. Ensure it has a 'text' or 'text_' column.");
      setErrorMessage(message);
      toast.error(message);
    } finally {
      setLoading(false);
      if (fileRef.current) fileRef.current.value = "";
    }
  };

  const handleDrop = (event: DragEvent<HTMLLabelElement>) => {
    event.preventDefault();
    setDragActive(false);
    void processFile(event.dataTransfer.files?.[0]);
  };

  const handleKeyDown = (event: KeyboardEvent<HTMLLabelElement>) => {
    if (event.key === "Enter" || event.key === " ") {
      event.preventDefault();
      fileRef.current?.click();
    }
  };

  return (
    <div className="min-h-screen bg-background">
      <PublicNavbar />
      <main className="page-content">
        <PageHeader eyebrow="Batch review analysis" title="CSV analyzer" description="Upload review text for row-by-row analysis and a downloadable report." />

        <section aria-label="CSV upload" className="glass-card p-4 sm:p-6">
          <input ref={fileRef} id="csv-upload" type="file" accept=".csv,text/csv" className="sr-only" onChange={(event) => void processFile(event.target.files?.[0])} />
          <label
            htmlFor="csv-upload"
            tabIndex={0}
            onKeyDown={handleKeyDown}
            onDragEnter={(event) => { event.preventDefault(); setDragActive(true); }}
            onDragOver={(event) => { event.preventDefault(); setDragActive(true); }}
            onDragLeave={(event) => { event.preventDefault(); if (event.currentTarget === event.target) setDragActive(false); }}
            onDrop={handleDrop}
            className={`flex min-h-52 cursor-pointer flex-col items-center justify-center rounded-xl border border-dashed px-5 py-8 text-center transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring ${dragActive ? "border-primary bg-accent/60" : "border-border bg-secondary/35 hover:border-primary/45 hover:bg-accent/30"}`}
          >
            {loading ? <Loader2 className="h-9 w-9 animate-spin text-primary" aria-hidden="true" /> : <UploadCloud className="h-9 w-9 text-primary" aria-hidden="true" />}
            <span className="mt-4 text-base font-semibold">{loading ? `Analyzing ${fileName}...` : fileName || "Drop your CSV here or browse files"}</span>
            <span className="mt-1 text-sm text-muted-foreground">CSV file · up to 10 MB and 5,000 reviews · text or text_ column</span>
            {!loading && <span className="mt-4 inline-flex h-9 items-center gap-2 rounded-md border border-input bg-card px-3 text-sm font-medium text-foreground shadow-sm"><FileText className="h-4 w-4" />Select CSV file</span>}
          </label>
          {errorMessage && <p role="alert" className="mt-4 rounded-lg border border-destructive/20 bg-destructive/5 px-3.5 py-2.5 text-sm text-destructive">{errorMessage}</p>}
          {loading && <p role="status" className="mt-3 flex items-center gap-2 text-sm text-muted-foreground"><FileSpreadsheet className="h-4 w-4" />The backend is analyzing the batch. Large files can take a little longer.</p>}
        </section>

        {result && <CsvResults result={result} />}
      </main>
    </div>
  );
}
