import { useEffect, useState } from "react";
import { StatCard } from "@/components/StatCard";
import { getAnalyticsSummary, getModelComparison, type AnalyticsSummary, type ModelComparison } from "@/lib/api";
import { exportDashboardToCSV, exportToPDF } from "@/lib/export";
import { motion } from "framer-motion";
import { BarChart3, AlertTriangle, CheckCircle, Activity, Download, FileDown } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  PieChart, Pie, Cell, ResponsiveContainer, BarChart, Bar, XAxis, YAxis, Tooltip, CartesianGrid,
  AreaChart, Area,
} from "recharts";
// import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer } from "recharts";
import { getFakeReviewCategories } from "@/lib/api";

const chartTooltipStyle = {
  background: "hsl(225, 14%, 10%)",
  border: "1px solid hsl(225, 12%, 16%)",
  borderRadius: "8px",
  color: "hsl(210, 20%, 92%)",
};

export default function AdminDashboard() {
  const [loading, setLoading] = useState(true);
  const [summaryError, setSummaryError] = useState(false);
  const [categoryData, setCategoryData] = useState<{ category: string; count: number }[]>([]);
  const [summary, setSummary] = useState<AnalyticsSummary | null>(null);
  const [modelComparison, setModelComparison] = useState<ModelComparison | null>(null);

  useEffect(() => {
    getAnalyticsSummary()
      .then(setSummary)
      .catch(() => setSummaryError(true))
      .finally(() => setLoading(false));

    getFakeReviewCategories()
      .then(setCategoryData)
      .catch(() => {});
    getModelComparison().then(setModelComparison).catch(() => {});
  }, []);

  const fakeCount = summary?.computer_generated ?? 0;
  const genuineCount = summary?.original_review ?? 0;
  const totalCount = summary?.total ?? 0;
  const fakeRate = `${(summary?.cg_rate_percentage ?? 0).toFixed(1)}%`;

  const pieData = [
    { name: "Computer Generated (CG)", value: fakeCount },
    { name: "Original Review (OR)", value: genuineCount },
  ];

  const barData = [
    { name: "Computer Generated (CG)", count: fakeCount },
    { name: "Original Review (OR)", count: genuineCount },
  ];

  const histBuckets = summary?.risk_distribution ?? [];
  const sentimentData = ["Positive", "Neutral", "Negative"].map((name) => ({
    name, count: summary?.sentiment_counts[name] ?? 0,
  }));
  const dailyTrends = summary?.daily_trends ?? [];

  return (
    <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.3 }} className="space-y-8">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-3xl font-bold">Dashboard</h1>
        <p className="text-muted-foreground">Aggregates use all stored analyses; history table shows the newest 50.</p>
        </div>
        {!loading && totalCount > 0 && (
          <div className="flex gap-2">
            <Button variant="outline" size="sm" onClick={() => exportDashboardToCSV({ total: totalCount, fake: fakeCount, genuine: genuineCount, fakeRate })}>
              <Download className="mr-2 h-4 w-4" />
              CSV
            </Button>
            <Button variant="outline" size="sm" onClick={exportToPDF}>
              <FileDown className="mr-2 h-4 w-4" />
              PDF
            </Button>
          </div>
        )}
      </div>

      {loading ? (
        <p className="text-muted-foreground">Loading data...</p>
      ) : summaryError || !summary ? (
        <p role="alert" className="text-destructive">Could not load stored analysis aggregates. Check the API connection and reload.</p>
      ) : (
        <>
          <div className="grid grid-cols-2 lg:grid-cols-5 gap-4">
            <StatCard title="Analyzed Reviews" value={totalCount} icon={BarChart3} />
            <StatCard title="Computer Generated" value={fakeCount} icon={AlertTriangle} color="destructive" />
            <StatCard title="Original Review" value={genuineCount} icon={CheckCircle} color="success" />
            <StatCard title="CG Class Rate" value={fakeRate} icon={Activity} color="warning" />
            <StatCard title="Average CG Risk" value={`${summary.average_risk_score.toFixed(1)}%`} icon={Activity} />
          </div>

          <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-6">
            <div className="glass-card p-6">
              <h3 className="font-semibold mb-4">CG vs OR corpus classes</h3>
              <div className="h-64">
                <ResponsiveContainer>
                  <PieChart>
                    <Pie data={pieData} cx="50%" cy="50%" innerRadius={50} outerRadius={80} paddingAngle={4} dataKey="value" strokeWidth={0}>
                      <Cell fill="hsl(0, 72%, 51%)" />
                      <Cell fill="hsl(142, 71%, 45%)" />
                    </Pie>
                    <Tooltip contentStyle={chartTooltipStyle} />
                  </PieChart>
                </ResponsiveContainer>
              </div>
              <div className="glass-card p-6">
              <h3 className="font-semibold mb-4">CG class by category</h3>
                <div className="h-64">
                  <ResponsiveContainer>
                    <BarChart data={categoryData}>
                      <CartesianGrid strokeDasharray="3 3" stroke="hsl(225, 12%, 16%)" />
                      <XAxis dataKey="category" stroke="hsl(215, 12%, 50%)" fontSize={12} />
                      <YAxis stroke="hsl(215, 12%, 50%)" fontSize={12} />
                      <Tooltip contentStyle={chartTooltipStyle} />
                      <Bar dataKey="count" fill="hsl(0, 72%, 51%)" radius={[6,6,0,0]} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
            </div>
            </div>

            <div className="glass-card p-6">
              <h3 className="font-semibold mb-4">Corpus class counts</h3>
              <div className="h-64">
                <ResponsiveContainer>
                  <BarChart data={barData}>
                    <CartesianGrid strokeDasharray="3 3" stroke="hsl(225, 12%, 16%)" />
                    <XAxis dataKey="name" stroke="hsl(215, 12%, 50%)" fontSize={12} />
                    <YAxis stroke="hsl(215, 12%, 50%)" fontSize={12} />
                    <Tooltip contentStyle={chartTooltipStyle} />
                    <Bar dataKey="count" radius={[6, 6, 0, 0]}>
                      <Cell fill="hsl(0, 72%, 51%)" />
                      <Cell fill="hsl(142, 71%, 45%)" />
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>

            <div className="glass-card p-6">
              <h3 className="font-semibold mb-4">CG probability distribution</h3>
              <div className="h-64">
                <ResponsiveContainer>
                  <AreaChart data={histBuckets}>
                    <CartesianGrid strokeDasharray="3 3" stroke="hsl(225, 12%, 16%)" />
                    <XAxis dataKey="range" stroke="hsl(215, 12%, 50%)" fontSize={10} angle={-30} textAnchor="end" height={50} />
                    <YAxis stroke="hsl(215, 12%, 50%)" fontSize={12} />
                    <Tooltip contentStyle={chartTooltipStyle} />
                    <Area type="monotone" dataKey="count" stroke="hsl(199, 89%, 48%)" fill="hsl(199, 89%, 48%)" fillOpacity={0.2} strokeWidth={2} />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            </div>

            <div className="glass-card p-6">
              <h3 className="font-semibold mb-4">Sentiment distribution</h3>
              <div className="h-64">
                <ResponsiveContainer>
                  <BarChart data={sentimentData}>
                    <CartesianGrid strokeDasharray="3 3" stroke="hsl(225, 12%, 16%)" />
                    <XAxis dataKey="name" stroke="hsl(215, 12%, 50%)" fontSize={12} />
                    <YAxis stroke="hsl(215, 12%, 50%)" fontSize={12} />
                    <Tooltip contentStyle={chartTooltipStyle} />
                    <Bar dataKey="count" fill="hsl(199, 89%, 48%)" radius={[6, 6, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>

            <div className="glass-card p-6 md:col-span-2">
              <h3 className="font-semibold mb-4">Daily analysis history · last 30 days</h3>
              <div className="h-64">
                <ResponsiveContainer>
                  <AreaChart data={dailyTrends}>
                    <CartesianGrid strokeDasharray="3 3" stroke="hsl(225, 12%, 16%)" />
                    <XAxis dataKey="date" stroke="hsl(215, 12%, 50%)" fontSize={10} tickFormatter={(value: string) => value.slice(5)} />
                    <YAxis stroke="hsl(215, 12%, 50%)" fontSize={12} />
                    <Tooltip contentStyle={chartTooltipStyle} />
                    <Area type="monotone" dataKey="total" name="Analyzed reviews" stroke="hsl(199, 89%, 48%)" fill="hsl(199, 89%, 48%)" fillOpacity={0.18} strokeWidth={2} />
                    <Area type="monotone" dataKey="computer_generated" name="CG corpus class" stroke="hsl(0, 72%, 51%)" fill="hsl(0, 72%, 51%)" fillOpacity={0.08} strokeWidth={2} />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            </div>
          </div>
          {modelComparison && (
            <div className="glass-card p-6 space-y-3">
              <div>
                <h2 className="text-lg font-semibold">Model comparison · held-out Salminen test set</h2>
                <p className="text-xs text-muted-foreground">{modelComparison.test_rows.toLocaleString()} reviews · CG=0 / OR=1 · serving default: {modelComparison.selected_classifier}</p>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead><tr className="border-b border-border text-left text-muted-foreground"><th className="py-2">Classifier</th><th>Accuracy</th><th>Balanced accuracy</th><th>Macro-F1</th><th>Brier (CG)</th></tr></thead>
                  <tbody>{modelComparison.models.map(({ classifier, test_metrics }) => {
                    const metrics = (test_metrics.test_metrics || test_metrics) as Record<string, number>;
                    return <tr key={classifier} className="border-b border-border/50"><td className="py-2 font-medium">{classifier}</td><td>{Number(metrics.accuracy).toFixed(4)}</td><td>{Number(metrics.balanced_accuracy).toFixed(4)}</td><td>{Number(metrics.f1_macro).toFixed(4)}</td><td>{Number(metrics.brier_score_cg).toFixed(4)}</td></tr>;
                  })}</tbody>
                </table>
              </div>
              <p className="text-xs text-muted-foreground">{modelComparison.selection_basis} Corpus performance is not a guarantee of detection accuracy on other review sources.</p>
            </div>
          )}
        </>
      )}
    </motion.div>
  );
}
