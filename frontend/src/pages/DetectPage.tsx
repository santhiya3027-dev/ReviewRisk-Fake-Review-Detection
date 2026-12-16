import { useState } from "react";
import { Loader2, Search, ShieldCheck, Sparkles } from "lucide-react";
import { PublicNavbar } from "@/components/PublicNavbar";
import { ResultDisplay } from "@/components/ResultDisplay";
import { PageHeader } from "@/components/shared/PageHeader";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { detectReview, getApiErrorMessage, type DetectionResult } from "@/lib/api";
import { toast } from "sonner";

const MAX_REVIEW_CHARS = 10000;

export default function DetectPage() {
  const [review, setReview] = useState("");
  const [result, setResult] = useState<DetectionResult | null>(null);
  const [loading, setLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState("");

  const handleAnalyze = async (event?: React.FormEvent) => {
    event?.preventDefault();
    if (!review.trim()) {
      setErrorMessage("Please enter a review to analyze.");
      toast.error("Please enter a review to analyze.");
      return;
    }
    setLoading(true);
    setErrorMessage("");
    setResult(null);
    try {
      setResult(await detectReview(review.trim(), "General"));
    } catch (error) {
      const message = getApiErrorMessage(error, "Failed to connect to the API. Make sure the backend is running.");
      setErrorMessage(message);
      toast.error(message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-background">
      <PublicNavbar />
      <main className="page-content max-w-5xl">
        <PageHeader eyebrow="Individual review analysis" title="Review detector" description="Analyze one review with the saved authenticity model and a separate VADER sentiment estimate." />

        <div className="grid gap-6 lg:grid-cols-[minmax(0,1.2fr)_minmax(260px,0.8fr)]">
          <form onSubmit={handleAnalyze} className="glass-card p-5 sm:p-7">
            <label htmlFor="review-input" className="text-sm font-semibold">Review text</label>
            <p id="review-input-help" className="mb-3 mt-1 text-sm text-muted-foreground">Paste the review as written. Punctuation and wording can provide useful model signals.</p>
            <Textarea
              id="review-input"
              aria-describedby="review-input-help review-character-count"
              placeholder="Paste a product review here..."
              value={review}
              maxLength={MAX_REVIEW_CHARS}
              onChange={(event) => {
                setReview(event.target.value);
                setResult(null);
                setErrorMessage("");
              }}
              className="min-h-48 resize-y rounded-xl border-border bg-background text-base leading-7 placeholder:text-muted-foreground/75 focus-visible:ring-primary"
            />
            <div className="mt-2 flex flex-wrap items-center justify-between gap-2">
              <p id="review-character-count" className="text-xs text-muted-foreground">{review.length.toLocaleString()} / {MAX_REVIEW_CHARS.toLocaleString()} characters</p>
              <p className="text-xs text-muted-foreground">Input is sent to the local ReviewRisk API.</p>
            </div>
            {errorMessage && <p role="alert" className="mt-4 rounded-lg border border-destructive/20 bg-destructive/5 px-3.5 py-2.5 text-sm text-destructive">{errorMessage}</p>}
            <Button type="submit" disabled={loading} className="mt-5 w-full gap-2 sm:w-auto sm:min-w-48">
              {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Search className="h-4 w-4" />}
              {loading ? "Analyzing review…" : "Analyze Review"}
            </Button>
          </form>

          <aside className="space-y-4">
            <section className="glass-card p-5">
              <div className="flex items-center gap-2"><span className="grid h-9 w-9 place-items-center rounded-lg bg-accent text-accent-foreground"><ShieldCheck className="h-4 w-4" /></span><h2 className="text-sm font-semibold">What the result means</h2></div>
              <ul className="mt-4 space-y-3 text-sm leading-6 text-muted-foreground">
                <li><strong className="text-foreground">CG / OR</strong> identify Salminen corpus classes, not a guarantee of fraud or truth.</li>
                <li><strong className="text-foreground">Suspicious</strong> indicates uncertainty in the model output.</li>
                <li><strong className="text-foreground">Risk and confidence</strong> are separate measures.</li>
                <li><strong className="text-foreground">Sentiment</strong> is estimated separately and does not determine authenticity.</li>
              </ul>
            </section>
            <section className="rounded-xl border border-primary/15 bg-accent/50 p-5">
              <div className="flex items-center gap-2 text-sm font-semibold text-accent-foreground"><Sparkles className="h-4 w-4" />How to get a useful analysis</div>
              <p className="mt-2 text-sm leading-6 text-accent-foreground/80">Include the complete review text. A short or context-free review may produce less informative signals.</p>
            </section>
          </aside>
        </div>

        {loading && <div role="status" className="mt-6 flex items-center gap-3 rounded-xl border border-border bg-card px-4 py-3 text-sm text-muted-foreground"><Loader2 className="h-4 w-4 animate-spin text-primary" />The local model is analyzing the review…</div>}
        {result && <ResultDisplay result={result} />}
      </main>
    </div>
  );
}
