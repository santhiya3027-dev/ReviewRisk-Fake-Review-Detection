import { useEffect, useState } from "react";
import { AlertTriangle, Activity, BarChart3, CheckCircle, Download, FileDown, ShieldAlert } from "lucide-react";
import { motion } from "framer-motion";
import { Cell, Pie, PieChart, ResponsiveContainer, Tooltip, Bar, BarChart, XAxis, YAxis, CartesianGrid, Area, AreaChart } from "recharts";
import { StatCard } from "@/components/StatCard";
import { PageHeader } from "@/components/shared/PageHeader";
import { StatePanel } from "@/components/shared/StatePanel";
import { RecentActivity } from "@/features/dashboard/RecentActivity";
import { Button } from "@/components/ui/button";
import { getAnalyticsSummary, getFakeReviewCategories, getModelComparison, getReviewLogs, type AnalyticsSummary, type ModelComparison, type ReviewLog } from "@/lib/api";
import { exportDashboardToCSV, exportToPDF } from "@/lib/export";

const tooltipStyle = {
  backgroundColor: "hsl(var(--popover))",
  border: "1px solid hsl(var(--border))",
  borderRadius: "10px",
  color: "hsl(var(--popover-foreground))",
  boxShadow: "0 8px 24px -12px rgb(15 23 42 / 0.28)",
};
const gridColor = "hsl(var(--border))";
const tickColor = "hsl(var(--muted-foreground))";

export default function AdminDashboard() {
  const [loading, setLoading] = useState(true);
  const [summaryError, setSummaryError] = useState(false);
  const [categoryData, setCategoryData] = useState<{ category: string; count: number }[]>([]);
  const [summary, setSummary] = useState<AnalyticsSummary | null>(null);
  const [modelComparison, setModelComparison] = useState<ModelComparison | null>(null);
  const [recentRows, setRecentRows] = useState<ReviewLog[]>([]);
  const [recentLoading, setRecentLoading] = useState(true);
  const [recentError, setRecentError] = useState(false);

  useEffect(() => {
    let active = true;
    getAnalyticsSummary()
      .then((data) => { if (active) setSummary(data); })
      .catch(() => { if (active) setSummaryError(true); })
      .finally(() => { if (active) setLoading(false); });
    getFakeReviewCategories().then((data) => { if (active) setCategoryData(data); }).catch(() => {});
    getModelComparison().then((data) => { if (active) setModelComparison(data); }).catch(() => {});
    getReviewLogs(5, 0)
      .then((rows) => { if (active) setRecentRows(rows); })
      .catch(() => { if (active) setRecentError(true); })
      .finally(() => { if (active) setRecentLoading(false); });
    return () => { active = false; };
  }, []);

  const fakeCount = summary?.computer_generated ?? 0;
  const genuineCount = summary?.original_review ?? 0;
  const totalCount = summary?.total ?? 0;
  const fakeRate = `${(summary?.cg_rate_percentage ?? 0).toFixed(1)}%`;
  const riskDistribution = summary?.risk_distribution ?? [];
  const sentimentData = ["Positive", "Neutral", "Negative"].map((name) => ({ name, count: summary?.sentiment_counts[name] ?? 0 }));

  return (
    <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.22 }} className="space-y-7">
      <PageHeader
        eyebrow="Admin workspace"
        title="Dashboard"
        description="Aggregates use all stored analyses; history shows the newest 50 records per page."
        actions={!loading && totalCount > 0 ? <>
          <Button variant="outline" size="sm" onClick={() => exportDashboardToCSV({ total: totalCount, fake: fakeCount, genuine: genuineCount, fakeRate })}><Download className="mr-2 h-4 w-4" />Export summary</Button>
          <Button variant="outline" size="sm" onClick={exportToPDF}><FileDown className="mr-2 h-4 w-4" />Print report</Button>
        </> : undefined}
      />

      {loading ? (
        <div role="status" aria-label="Loading dashboard" className="grid gap-4 sm:grid-cols-2 xl:grid-cols-5">
          {[0, 1, 2, 3, 4].map((item) => <div key={item} className="glass-card h-28 animate-pulse bg-secondary/50" />)}
        </div>
      ) : summaryError || !summary ? (
        <StatePanel tone="error" icon={<ShieldAlert className="h-5 w-5" />} title="Dashboard data could not be loaded" description="Check the API connection and your admin session, then reload the page." />
      ) : (
        <>
          <section aria-label="Stored analysis overview" className="grid min-w-0 grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-5">
            <StatCard title="Analyzed Reviews" value={totalCount} icon={BarChart3} subtitle="All stored analyses" />
            <StatCard title="Computer Generated" value={fakeCount} icon={AlertTriangle} color="destructive" subtitle="Corpus class CG" />
            <StatCard title="Original Review" value={genuineCount} icon={CheckCircle} color="success" subtitle="Corpus class OR" />
            <StatCard title="CG Class Rate" value={fakeRate} icon={Activity} color="warning" subtitle="Share labelled CG by model" />
            <StatCard title="Average CG Risk" value={`${summary.average_risk_score.toFixed(1)}%`} icon={Activity} subtitle="Mean CG probability" />
          </section>

          <section aria-label="Analysis charts" className="grid min-w-0 gap-4 md:grid-cols-2 xl:grid-cols-3">
            <article className="glass-card min-w-0 p-4 sm:p-5">
              <div><h2 className="font-semibold">CG vs OR corpus classes</h2><p className="mt-1 text-xs text-muted-foreground">Counts across stored analysis</p></div>
              {totalCount === 0 ? <p className="flex h-56 items-center justify-center text-sm text-muted-foreground">No analyses to chart yet.</p> : <div className="mt-3 h-56" aria-label="Donut chart of CG and OR class counts"><ResponsiveContainer width="100%" height="100%"><PieChart>
                <Pie data={[{ name: "Computer Generated (CG)", value: fakeCount }, { name: "Original Review (OR)", value: genuineCount }]} cx="50%" cy="50%" innerRadius={58} outerRadius={86} paddingAngle={3} dataKey="value" strokeWidth={0}>
                  <Cell fill="hsl(var(--chart-fake))" /><Cell fill="hsl(var(--chart-genuine))" />
                </Pie><Tooltip contentStyle={tooltipStyle} />
              </PieChart></ResponsiveContainer></div>}
              <div className="mt-1 flex flex-wrap justify-center gap-x-4 gap-y-2 text-xs text-muted-foreground"><span className="inline-flex items-center gap-2"><i className="h-2.5 w-2.5 rounded-full bg-destructive" />CG · Computer Generated</span><span className="inline-flex items-center gap-2"><i className="h-2.5 w-2.5 rounded-full bg-success" />OR · Original Review</span></div>
            </article>

            <article className="glass-card min-w-0 p-4 sm:p-5">
              <div><h2 className="font-semibold">CG class by category</h2><p className="mt-1 text-xs text-muted-foreground">Stored analyses, grouped by category</p></div>
              <div className="mt-3 h-64" aria-label="Bar chart of CG class by category"><ResponsiveContainer width="100%" height="100%"><BarChart data={categoryData} margin={{ top: 8, right: 8, bottom: 8, left: -18 }}>
                <CartesianGrid strokeDasharray="3 3" stroke={gridColor} vertical={false} /><XAxis dataKey="category" stroke={tickColor} fontSize={11} tickLine={false} axisLine={false} /><YAxis stroke={tickColor} fontSize={11} tickLine={false} axisLine={false} allowDecimals={false} /><Tooltip contentStyle={tooltipStyle} /><Bar dataKey="count" name="CG-class reviews" fill="hsl(var(--chart-fake))" radius={[5, 5, 0, 0]} maxBarSize={48} />
              </BarChart></ResponsiveContainer></div>
            </article>

            <article className="glass-card min-w-0 p-4 sm:p-5">
              <div><h2 className="font-semibold">CG probability distribution</h2><p className="mt-1 text-xs text-muted-foreground">Risk scores across stored analyses</p></div>
              <div className="mt-3 h-64" aria-label="Area chart of CG risk distribution"><ResponsiveContainer width="100%" height="100%"><AreaChart data={riskDistribution} margin={{ top: 8, right: 8, bottom: 8, left: -18 }}>
                <CartesianGrid strokeDasharray="3 3" stroke={gridColor} /><XAxis dataKey="range" stroke={tickColor} fontSize={10} tickLine={false} axisLine={false} interval="preserveStartEnd" /><YAxis stroke={tickColor} fontSize={11} tickLine={false} axisLine={false} allowDecimals={false} /><Tooltip contentStyle={tooltipStyle} /><Area type="monotone" dataKey="count" name="Reviews" stroke="hsl(var(--primary))" fill="hsl(var(--primary))" fillOpacity={0.12} strokeWidth={2} />
              </AreaChart></ResponsiveContainer></div>
            </article>

            <article className="glass-card min-w-0 p-4 sm:p-5">
              <div><h2 className="font-semibold">Sentiment distribution</h2><p className="mt-1 text-xs text-muted-foreground">Independent VADER output</p></div>
              <div className="mt-3 h-64" aria-label="Bar chart of sentiment labels"><ResponsiveContainer width="100%" height="100%"><BarChart data={sentimentData} margin={{ top: 8, right: 8, bottom: 8, left: -18 }}>
                <CartesianGrid strokeDasharray="3 3" stroke={gridColor} vertical={false} /><XAxis dataKey="name" stroke={tickColor} fontSize={11} tickLine={false} axisLine={false} /><YAxis stroke={tickColor} fontSize={11} tickLine={false} axisLine={false} allowDecimals={false} /><Tooltip contentStyle={tooltipStyle} /><Bar dataKey="count" name="Reviews" fill="hsl(var(--primary))" radius={[5, 5, 0, 0]} maxBarSize={48} />
              </BarChart></ResponsiveContainer></div>
            </article>

            <article className="glass-card min-w-0 p-4 sm:p-5 md:col-span-2">
              <div><h2 className="font-semibold">Daily analysis history · last 30 days</h2><p className="mt-1 text-xs text-muted-foreground">Stored analyses by day and corpus class</p></div>
              <div className="mt-3 h-64" aria-label="Area chart of stored review analyses by day"><ResponsiveContainer width="100%" height="100%"><AreaChart data={summary.daily_trends} margin={{ top: 8, right: 12, bottom: 8, left: -18 }}>
                <CartesianGrid strokeDasharray="3 3" stroke={gridColor} /><XAxis dataKey="date" stroke={tickColor} fontSize={10} tickLine={false} axisLine={false} minTickGap={24} tickFormatter={(value: string) => value.slice(5)} /><YAxis stroke={tickColor} fontSize={11} tickLine={false} axisLine={false} allowDecimals={false} /><Tooltip contentStyle={tooltipStyle} /><Area type="monotone" dataKey="total" name="Analyzed reviews" stroke="hsl(var(--primary))" fill="hsl(var(--primary))" fillOpacity={0.12} strokeWidth={2} /><Area type="monotone" dataKey="computer_generated" name="CG corpus class" stroke="hsl(var(--chart-fake))" fill="hsl(var(--chart-fake))" fillOpacity={0.05} strokeWidth={2} />
              </AreaChart></ResponsiveContainer></div>
            </article>
          </section>

          {modelComparison ? <section className="glass-card min-w-0 overflow-hidden">
            <div className="border-b border-border px-5 py-4 sm:px-6"><h2 className="font-semibold">Model comparison · held-out Salminen test set</h2><p className="mt-1 text-xs leading-5 text-muted-foreground">{modelComparison.test_rows.toLocaleString()} reviews · CG=0 / OR=1 · serving default: {modelComparison.selected_classifier}</p></div>
            <div className="overflow-x-auto"><table className="w-full min-w-[680px] text-sm">
              <thead><tr className="border-b border-border text-left text-xs text-muted-foreground"><th scope="col" className="px-5 py-3 font-medium sm:px-6">Classifier</th><th scope="col" className="px-3 py-3 font-medium">Accuracy</th><th scope="col" className="px-3 py-3 font-medium">Balanced accuracy</th><th scope="col" className="px-3 py-3 font-medium">Macro-F1</th><th scope="col" className="px-3 py-3 font-medium">Brier (CG)</th></tr></thead>
              <tbody>{modelComparison.models.map(({ classifier, test_metrics }) => {
                const metrics = (test_metrics.test_metrics || test_metrics) as Record<string, number>;
                return <tr key={classifier} className="border-b border-border/60 last:border-0"><th scope="row" className="px-5 py-3 text-left font-medium sm:px-6">{classifier}</th><td className="px-3 py-3 tabular-nums">{Number(metrics.accuracy).toFixed(4)}</td><td className="px-3 py-3 tabular-nums">{Number(metrics.balanced_accuracy).toFixed(4)}</td><td className="px-3 py-3 tabular-nums">{Number(metrics.f1_macro).toFixed(4)}</td><td className="px-3 py-3 tabular-nums">{Number(metrics.brier_score_cg).toFixed(4)}</td></tr>;
              })}</tbody>
            </table></div>
            <p className="px-5 py-3 text-xs leading-5 text-muted-foreground sm:px-6">{modelComparison.selection_basis}. Performance on the Salminen corpus does not establish performance on other review sources.</p>
          </section> : <section className="glass-card p-5"><h2 className="font-semibold">Model comparison unavailable</h2><p className="mt-1 text-sm text-muted-foreground">The saved evaluation summary could not be loaded.</p></section>}

          <RecentActivity rows={recentRows} loading={recentLoading} error={recentError} />
          <p className="text-xs leading-5 text-muted-foreground">CG means Computer Generated and OR means Original Review in the source corpus. The dashboard reports estimates and aggregate history; it does not establish fraud or authenticity.</p>
        </>
      )}
    </motion.div>
  );
}
