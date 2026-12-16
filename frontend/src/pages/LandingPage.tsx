import { Link } from "react-router-dom";
import { ArrowRight, BarChart3, BrainCircuit, FileSpreadsheet, MessageSquareText, ShieldCheck, Sparkles, Upload, Workflow } from "lucide-react";
import { Button } from "@/components/ui/button";
import { PublicNavbar } from "@/components/PublicNavbar";

const capabilities = [
  { icon: BrainCircuit, title: "Corpus-based authenticity", body: "ReviewRisk estimates whether text resembles Computer Generated or Original Review examples in the Salminen corpus." },
  { icon: MessageSquareText, title: "Independent sentiment", body: "VADER reports Positive, Negative, or Neutral sentiment separately from the authenticity estimate." },
  { icon: FileSpreadsheet, title: "Batch review screening", body: "Upload a validated CSV, inspect each row, and download the resulting report." },
  { icon: BarChart3, title: "History and analytics", body: "Authorized admins can review stored analyses, filter history, and view aggregate charts." },
];

const steps = [
  { number: "01", title: "Add review text", body: "Enter one review or choose a CSV with a supported text column." },
  { number: "02", title: "Review the analysis", body: "See corpus probabilities, risk, confidence, sentiment, and available explanations." },
  { number: "03", title: "Use the result carefully", body: "Treat the output as a screening estimate. It cannot establish truth or intent." },
];

export default function LandingPage() {
  return (
    <div className="min-h-screen bg-background">
      <PublicNavbar />

      <main>
        <section className="relative overflow-hidden border-b border-border" style={{ background: "var(--gradient-hero)" }}>
          <div aria-hidden="true" className="pointer-events-none absolute inset-0 dot-grid opacity-35" />
          <div className="page-container relative grid min-h-[560px] items-center gap-10 py-20 lg:grid-cols-[1.08fr_0.92fr] lg:gap-12 lg:py-24">
            <div className="max-w-2xl">
              <div className="mb-6 inline-flex items-center gap-2 rounded-full border border-primary/15 bg-white/70 px-3.5 py-2 text-sm font-medium text-primary shadow-sm">
                <Sparkles className="h-4 w-4" /> Review intelligence for human review
              </div>
              <h1 className="text-[2.25rem] font-semibold leading-[1.08] tracking-tight text-foreground sm:text-[2.75rem] lg:text-[3.15rem]">
                Detect <span className="text-primary">Fake Reviews</span> Instantly
              </h1>
              <p className="mt-6 max-w-xl text-lg leading-8 text-muted-foreground">
                Screen product review text with machine learning, understand uncertainty, and view sentiment in a separate analysis.
              </p>
              <div className="mt-8 flex flex-col gap-3 sm:flex-row">
                <Button asChild size="lg" className="gap-2 shadow-md">
                  <Link to="/detect"><ShieldCheck className="h-4 w-4" />Try AI Detector<ArrowRight className="ml-1 h-4 w-4" /></Link>
                </Button>
                <Button asChild variant="outline" size="lg" className="border-border bg-white/75">
                  <Link to="/demo-shop">Explore Demo</Link>
                </Button>
              </div>
              <div className="mt-8 flex flex-wrap gap-x-5 gap-y-2 text-xs font-medium text-muted-foreground">
                <span className="inline-flex items-center gap-2"><span className="h-2 w-2 rounded-full bg-primary" />Calibrated Linear SVM serving model</span>
                <span className="inline-flex items-center gap-2"><span className="h-2 w-2 rounded-full bg-success" />VADER sentiment is independent</span>
              </div>
            </div>

            <div className="relative mx-auto w-full max-w-[510px]">
              <div className="absolute -inset-5 rounded-[2rem] bg-primary/5 blur-2xl" aria-hidden="true" />
              <div className="glass-card relative overflow-hidden p-5 sm:p-6">
                <div className="flex items-center justify-between border-b border-border pb-4">
                  <div className="flex items-center gap-3"><span className="grid h-9 w-9 place-items-center rounded-lg bg-primary/10 text-primary"><ShieldCheck className="h-5 w-5" /></span><div><p className="text-sm font-semibold">Analysis overview</p><p className="text-xs text-muted-foreground">Separate, reviewable outputs</p></div></div>
                  <span className="status-badge border-primary/15 bg-accent text-accent-foreground">Local model</span>
                </div>
                <div className="mt-5 space-y-3">
                  <div className="rounded-xl border border-border bg-background p-4">
                    <div className="flex items-center gap-2 text-sm font-semibold"><BrainCircuit className="h-4 w-4 text-primary" />Authenticity analysis</div>
                    <p className="mt-2 text-xs leading-5 text-muted-foreground">Corpus classes: CG · Computer Generated and OR · Original Review</p>
                    <div className="mt-3 grid grid-cols-3 gap-2 text-center text-[11px] font-medium">
                      <span className="rounded-md bg-success/10 px-2 py-2 text-success">Likely Genuine</span>
                      <span className="rounded-md bg-warning/10 px-2 py-2 text-warning">Suspicious</span>
                      <span className="rounded-md bg-destructive/10 px-2 py-2 text-destructive">Likely Fake</span>
                    </div>
                  </div>
                  <div className="grid gap-3 sm:grid-cols-2">
                    <div className="rounded-xl border border-border bg-background p-4"><p className="text-xs font-semibold text-primary">Risk score</p><p className="mt-1 text-xs leading-5 text-muted-foreground">100 × P(CG)</p></div>
                    <div className="rounded-xl border border-border bg-background p-4"><p className="text-xs font-semibold text-primary">Model confidence</p><p className="mt-1 text-xs leading-5 text-muted-foreground">100 × max(P(CG), P(OR))</p></div>
                  </div>
                  <div className="flex items-center justify-between rounded-xl border border-success/15 bg-success/5 p-4 text-sm">
                    <span className="flex items-center gap-2 text-muted-foreground"><MessageSquareText className="h-4 w-4 text-success" />Independent VADER sentiment</span><span className="text-xs font-medium text-success">Positive · Negative · Neutral</span>
                  </div>
                </div>
                <p className="mt-4 text-[11px] leading-5 text-muted-foreground">CG and OR describe corpus classes, not proof of fraud or authenticity.</p>
              </div>
            </div>
          </div>
        </section>

        <section className="page-container py-16 sm:py-20">
          <div className="max-w-2xl">
            <p className="section-label">ReviewRisk capabilities</p>
            <h2 className="mt-3 text-3xl font-semibold tracking-tight sm:text-4xl">A careful view of review text</h2>
            <p className="mt-4 leading-7 text-muted-foreground">Use the application to screen individual reviews or batches, then inspect the separate signals and stored analysis history.</p>
          </div>
          <div className="mt-9 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            {capabilities.map(({ icon: Icon, title, body }) => (
              <article key={title} className="glass-card p-5 transition-shadow hover:shadow-md">
                <span className="grid h-10 w-10 place-items-center rounded-xl bg-accent text-accent-foreground"><Icon className="h-5 w-5" /></span>
                <h3 className="mt-5 text-base font-semibold">{title}</h3>
                <p className="mt-2 text-sm leading-6 text-muted-foreground">{body}</p>
              </article>
            ))}
          </div>
        </section>

        <section className="border-y border-border bg-white/65">
          <div className="page-container grid gap-10 py-16 lg:grid-cols-[0.8fr_1.2fr] lg:py-20">
            <div>
              <p className="section-label">How it works</p>
              <h2 className="mt-3 text-3xl font-semibold tracking-tight">From text to a reviewable estimate</h2>
              <p className="mt-4 leading-7 text-muted-foreground">The output describes patterns learned from a defined corpus. It is designed to support inspection, not replace a decision-maker.</p>
            </div>
            <div className="grid gap-3 sm:grid-cols-3">
              {steps.map((step) => (
                <article key={step.number} className="rounded-xl border border-border bg-background p-5">
                  <p className="text-xs font-semibold tracking-[0.12em] text-primary">{step.number}</p>
                  <h3 className="mt-4 text-base font-semibold">{step.title}</h3>
                  <p className="mt-2 text-sm leading-6 text-muted-foreground">{step.body}</p>
                </article>
              ))}
            </div>
          </div>
        </section>

        <section className="page-container py-16 sm:py-20">
          <div className="flex flex-col gap-6 rounded-2xl border border-border bg-white p-6 shadow-sm sm:p-9 lg:flex-row lg:items-center lg:justify-between">
            <div className="max-w-2xl">
              <p className="section-label">Recorded model evaluation</p>
              <h2 className="mt-2 text-2xl font-semibold tracking-tight">Calibrated Linear SVM macro-F1: 94.52%</h2>
              <p className="mt-2 text-sm leading-6 text-muted-foreground">Previously recorded on the Salminen held-out test split. This result does not establish performance on other datasets or domains.</p>
            </div>
            <Button asChild variant="outline" className="shrink-0 gap-2">
              <Link to="/admin/login"><Workflow className="h-4 w-4" />Admin analytics</Link>
            </Button>
          </div>
        </section>

        <section className="border-t border-border bg-primary text-primary-foreground">
          <div className="page-container flex flex-col items-start justify-between gap-6 py-10 sm:flex-row sm:items-center">
            <div><h2 className="text-2xl font-semibold">Explore a review analysis</h2><p className="mt-1 text-sm text-primary-foreground/75">Try an individual review or analyze a CSV batch.</p></div>
            <div className="flex flex-wrap gap-2">
              <Button asChild variant="secondary"><Link to="/detect">Analyze a review</Link></Button>
              <Button asChild variant="outline" className="border-primary-foreground/30 bg-transparent text-primary-foreground hover:bg-primary-foreground/10"><Link to="/csv-analyzer"><Upload className="mr-2 h-4 w-4" />CSV analyzer</Link></Button>
            </div>
          </div>
        </section>
      </main>

      <footer className="border-t border-border bg-background">
        <div className="page-container flex flex-col gap-5 py-7 sm:flex-row sm:items-center sm:justify-between">
          <Link to="/" className="flex items-center gap-2 font-semibold"><ShieldCheck className="h-5 w-5 text-primary" />ReviewRisk</Link>
          <nav aria-label="Footer navigation" className="flex flex-wrap gap-x-5 gap-y-2 text-sm text-muted-foreground">
            <Link className="hover:text-foreground" to="/detect">Review detection</Link>
            <Link className="hover:text-foreground" to="/csv-analyzer">CSV analysis</Link>
            <Link className="hover:text-foreground" to="/demo-shop">Demo Shop</Link>
            <Link className="hover:text-foreground" to="/admin/login">Admin</Link>
          </nav>
          <p className="text-xs text-muted-foreground">Academic project demonstration</p>
        </div>
      </footer>
    </div>
  );
}
