import { motion } from "framer-motion";
import { Pie, PieChart, Cell, ResponsiveContainer, Tooltip } from "recharts";
import { Activity, AlertTriangle, CheckCircle2, Info, MessageSquareText, ShieldCheck } from "lucide-react";
import type { DetectionResult } from "@/lib/api";

interface Props { result: DetectionResult; }

const labelStyles = {
  "Likely Genuine": { tone: "border-success/25 bg-success/10 text-success", icon: CheckCircle2 },
  Suspicious: { tone: "border-warning/30 bg-warning/10 text-warning", icon: AlertTriangle },
  "Likely Fake": { tone: "border-destructive/25 bg-destructive/10 text-destructive", icon: ShieldCheck },
} as const;

export function ResultDisplay({ result }: Props) {
  const visual = labelStyles[result.authenticity];
  const StatusIcon = visual.icon;
  const classData = [
    { name: "CG · Computer Generated", value: +(result.fake_probability * 100).toFixed(1), fill: "hsl(var(--chart-fake))" },
    { name: "OR · Original Review", value: +(result.genuine_probability * 100).toFixed(1), fill: "hsl(var(--chart-genuine))" },
  ];

  return (
    <motion.section
      aria-label="Review analysis results"
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.22 }}
      className="glass-card mt-6 overflow-hidden"
    >
      <div className="flex flex-col gap-5 border-b border-border p-5 sm:flex-row sm:items-center sm:justify-between sm:p-6">
        <div className="flex items-start gap-4">
          <div className={`rounded-xl border p-3 ${visual.tone}`}><StatusIcon className="h-6 w-6" aria-hidden="true" /></div>
          <div>
            <p className="section-label">Authenticity estimate</p>
            <h2 className="mt-1 text-xl font-semibold tracking-tight" data-testid="authenticity-result">{result.authenticity}</h2>
            <p className="mt-1 text-sm text-muted-foreground">Corpus class: {result.dataset_label} · {result.dataset_label_meaning}</p>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {result.classifier && <span className="status-badge border-border bg-secondary text-muted-foreground">{result.classifier}</span>}
          {result.model_version && <span className="status-badge border-border bg-secondary text-muted-foreground">{result.model_version}</span>}
        </div>
      </div>

      <div className="grid gap-6 p-5 sm:p-6 lg:grid-cols-[minmax(0,1.05fr)_minmax(0,1fr)]">
        <section aria-labelledby="class-probability-heading" className="min-w-0">
          <div className="mb-2 flex items-center gap-2">
            <h3 id="class-probability-heading" className="text-sm font-semibold">Corpus class probabilities</h3>
            <span title="Probabilities estimate the model's class preference; they do not prove intent or truth." className="text-muted-foreground"><Info className="h-3.5 w-3.5" /></span>
          </div>
          <div className="grid grid-cols-1 items-center gap-2 sm:grid-cols-[190px_minmax(0,1fr)]">
            <div className="mx-auto h-44 w-full max-w-[190px]" role="img" aria-label={`Computer Generated probability ${(result.fake_probability * 100).toFixed(1)} percent; Original Review probability ${(result.genuine_probability * 100).toFixed(1)} percent`}>
              <ResponsiveContainer>
                <PieChart>
                  <Pie data={classData} dataKey="value" nameKey="name" cx="50%" cy="50%" innerRadius={54} outerRadius={74} paddingAngle={3} strokeWidth={0} isAnimationActive={false}>
                    {classData.map((entry) => <Cell key={entry.name} fill={entry.fill} />)}
                  </Pie>
                  <Tooltip formatter={(value: number) => `${value.toFixed(1)}%`} />
                </PieChart>
              </ResponsiveContainer>
            </div>
            <div className="space-y-3">
              <div className="flex items-start justify-between gap-3 rounded-lg bg-secondary/70 px-3.5 py-3">
                <div className="flex min-w-0 items-start gap-2.5"><span className="mt-1.5 h-2.5 w-2.5 shrink-0 rounded-full bg-destructive" /><span className="text-sm leading-5 text-muted-foreground">Computer Generated (CG)</span></div>
                <strong className="shrink-0 text-sm tabular-nums">{(result.fake_probability * 100).toFixed(1)}%</strong>
              </div>
              <div className="flex items-start justify-between gap-3 rounded-lg bg-secondary/70 px-3.5 py-3">
                <div className="flex min-w-0 items-start gap-2.5"><span className="mt-1.5 h-2.5 w-2.5 shrink-0 rounded-full bg-success" /><span className="text-sm leading-5 text-muted-foreground">Original Review (OR)</span></div>
                <strong className="shrink-0 text-sm tabular-nums">{(result.genuine_probability * 100).toFixed(1)}%</strong>
              </div>
            </div>
          </div>
          <p className="mt-3 rounded-lg border border-border bg-background px-3.5 py-3 text-xs leading-5 text-muted-foreground">CG means Computer Generated and OR means Original Review in the Salminen corpus. These labels do not prove fraud or truth.</p>
        </section>

        <section aria-label="Risk, confidence and sentiment" className="grid gap-3 sm:grid-cols-2 lg:grid-cols-1 xl:grid-cols-2">
          <div className="rounded-xl border border-border bg-background p-4">
            <div className="flex items-center gap-2 text-sm font-medium text-muted-foreground"><Activity className="h-4 w-4 text-primary" />Risk score (CG probability)</div>
            <div className="mt-3 flex items-end justify-between gap-3">
              <span className="text-2xl font-semibold tabular-nums">{result.risk_score}<span className="text-sm font-medium text-muted-foreground">/100</span></span>
              <span className="text-xs text-muted-foreground">P(CG) × 100</span>
            </div>
            <div className="mt-3 h-2 overflow-hidden rounded-full bg-secondary" role="meter" aria-label="Risk score" aria-valuemin={0} aria-valuemax={100} aria-valuenow={result.risk_score}>
              <div className="h-full rounded-full bg-primary transition-[width] duration-300" style={{ width: `${Math.min(100, Math.max(0, result.risk_score))}%` }} />
            </div>
          </div>
          <div className="rounded-xl border border-border bg-background p-4">
            <div className="flex items-center gap-2 text-sm font-medium text-muted-foreground"><ShieldCheck className="h-4 w-4 text-primary" />Model confidence:</div>
            <div className="mt-3 text-2xl font-semibold tabular-nums">{result.confidence_percentage}<span className="text-sm font-medium text-muted-foreground">%</span></div>
            <p className="mt-2 text-xs leading-5 text-muted-foreground">Largest of the CG and OR probabilities. This is separate from risk score.</p>
          </div>
          <div className="rounded-xl border border-border bg-background p-4 sm:col-span-2 lg:col-span-1 xl:col-span-2">
            <div className="flex items-center justify-between gap-4">
              <div>
                <div className="flex items-center gap-2 text-sm font-medium text-muted-foreground"><MessageSquareText className="h-4 w-4 text-primary" />Independent sentiment</div>
                <p className="mt-2 text-lg font-semibold">Sentiment: <span>{result.sentiment}</span></p>
              </div>
              <span className="rounded-lg bg-accent px-3 py-2 text-sm font-semibold tabular-nums text-accent-foreground">{result.sentiment_score.toFixed(4)}</span>
            </div>
            <p className="mt-2 text-xs leading-5 text-muted-foreground">VADER sentiment does not determine authenticity.</p>
          </div>
        </section>
      </div>

      <div className="grid gap-4 border-t border-border bg-secondary/35 p-5 sm:p-6 lg:grid-cols-2">
        <section aria-labelledby="heuristic-heading" className="min-w-0">
          <h3 id="heuristic-heading" className="text-sm font-semibold">Heuristic observations</h3>
          <p className="mt-1 text-xs text-muted-foreground">Rule-based language observations. They are not model feature weights or proof of deception.</p>
          <ul className="mt-3 space-y-2 text-sm leading-5 text-foreground">
            {(result.heuristic_explanations ?? result.explanations).map((explanation) => <li key={explanation} className="flex gap-2"><span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-warning" /><span>{explanation}</span></li>)}
          </ul>
        </section>

        {result.model_explanation?.available ? (
          <section aria-labelledby="svm-explanation-heading" className="min-w-0 rounded-xl border border-border bg-card p-4">
            <h3 id="svm-explanation-heading" className="text-sm font-semibold">Linear SVM term contributions</h3>
            <p className="mt-1 text-xs leading-5 text-muted-foreground">{result.model_explanation.note}</p>
            <div className="mt-4 grid gap-4 sm:grid-cols-2">
              <div>
                <h4 className="text-xs font-semibold text-destructive">Toward CG</h4>
                <ul className="mt-2 space-y-1.5 text-xs text-muted-foreground">
                  {(result.model_explanation.toward_cg ?? []).map((item) => <li key={`cg-${item.term}`} className="flex justify-between gap-2"><span className="truncate">{item.term}: {item.raw_margin_contribution.toFixed(4)} raw margin</span></li>)}
                </ul>
                {(result.model_explanation.toward_cg ?? []).length === 0 && <p className="mt-2 text-xs text-muted-foreground">No active terms contributed in this direction.</p>}
              </div>
              <div>
                <h4 className="text-xs font-semibold text-success">Toward OR</h4>
                <ul className="mt-2 space-y-1.5 text-xs text-muted-foreground">
                  {(result.model_explanation.toward_or ?? []).map((item) => <li key={`or-${item.term}`} className="flex justify-between gap-2"><span className="truncate">{item.term}: +{item.raw_margin_contribution.toFixed(4)} raw margin</span></li>)}
                </ul>
                {(result.model_explanation.toward_or ?? []).length === 0 && <p className="mt-2 text-xs text-muted-foreground">No active terms contributed in this direction.</p>}
              </div>
            </div>
            <p className="mt-4 border-t border-border pt-3 text-xs leading-5 text-muted-foreground">Averaged raw LinearSVC contributions across calibration folds. These are raw decision margins, separate from calibrated probabilities, and do not establish cause.</p>
          </section>
        ) : (
          <section className="rounded-xl border border-border bg-card p-4">
            <h3 className="text-sm font-semibold">Model-linked explanation</h3>
            <p className="mt-2 text-sm leading-6 text-muted-foreground">{result.model_explanation?.reason ?? "Term contributions are available for the calibrated Linear SVM serving model."}</p>
          </section>
        )}

        <div className="flex flex-col gap-2 border-t border-border pt-4 text-xs leading-5 text-muted-foreground lg:col-span-2 sm:flex-row sm:items-start sm:justify-between">
          <p>{result.interpretation_note}</p>
          <p className="shrink-0">{result.duplicate_similarity === 1 ? "Exact normalized text match in analysis history." : "No exact normalized text match in analysis history."} Duplicate matching does not decide authenticity.</p>
        </div>
      </div>
    </motion.section>
  );
}
