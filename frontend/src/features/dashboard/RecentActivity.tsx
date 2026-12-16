import { Link } from "react-router-dom";
import { ArrowRight, Clock3 } from "lucide-react";
import type { ReviewLog } from "@/lib/api";

interface RecentActivityProps {
  rows: ReviewLog[];
  loading?: boolean;
  error?: boolean;
}

function formatDate(value?: string | null) {
  if (!value) return "Date unavailable";
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? "Date unavailable" : date.toLocaleString();
}

export function RecentActivity({ rows, loading = false, error = false }: RecentActivityProps) {
  return (
    <section aria-labelledby="recent-activity-title" className="glass-card min-w-0 overflow-hidden">
      <div className="flex items-center justify-between gap-4 border-b border-border px-5 py-4 sm:px-6">
        <div>
          <h2 id="recent-activity-title" className="font-semibold">Recent activity</h2>
          <p className="mt-1 text-xs text-muted-foreground">Latest stored review analyses</p>
        </div>
        <Link to="/admin/logs" className="inline-flex shrink-0 items-center gap-1.5 rounded-md px-2 py-1.5 text-sm font-medium text-primary hover:bg-accent focus-visible:outline-offset-2">
          Review history <ArrowRight className="h-4 w-4" />
        </Link>
      </div>

      {loading ? (
        <div role="status" className="space-y-3 p-5" aria-label="Loading recent activity">
          {[0, 1, 2].map((item) => <div key={item} className="h-12 animate-pulse rounded-lg bg-secondary" />)}
        </div>
      ) : error ? (
        <p role="status" className="px-5 py-8 text-sm text-muted-foreground">Recent activity is temporarily unavailable.</p>
      ) : rows.length === 0 ? (
        <p className="px-5 py-8 text-sm text-muted-foreground">No stored analyses yet.</p>
      ) : (
        <ul className="divide-y divide-border">
          {rows.slice(0, 5).map((row) => {
            const cg = row.prediction === "Fake Review";
            return (
              <li key={row.id} className="flex min-w-0 items-start gap-3 px-5 py-4 sm:px-6">
                <span className={`mt-0.5 grid h-8 w-8 shrink-0 place-items-center rounded-lg text-xs font-bold ${cg ? "bg-destructive/10 text-destructive" : "bg-success/10 text-success"}`}>
                  {cg ? "CG" : "OR"}
                </span>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-medium text-foreground">{row.review_text}</p>
                  <p className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-muted-foreground">
                    <span>{row.authenticity || row.prediction}</span><span aria-hidden="true">·</span>
                    <span>{row.sentiment || "Sentiment unavailable"}</span><span aria-hidden="true">·</span>
                    <span className="inline-flex items-center gap-1"><Clock3 className="h-3 w-3" />{formatDate(row.created_at)}</span>
                  </p>
                </div>
                {row.risk_score != null && <span className="shrink-0 text-xs tabular-nums text-muted-foreground">{row.risk_score.toFixed(1)}% risk</span>}
              </li>
            );
          })}
        </ul>
      )}
      <p className="border-t border-border px-5 py-3 text-[11px] leading-5 text-muted-foreground sm:px-6">CG means Computer Generated and OR means Original Review in the source corpus. These are model estimates, not proof of fraud or authenticity.</p>
    </section>
  );
}
