import { useEffect, useState } from "react";
import { motion } from "framer-motion";
import { Download, FileDown, FileText, Filter, Loader2, Search, ShieldAlert, ShieldCheck } from "lucide-react";
import { PageHeader } from "@/components/shared/PageHeader";
import { StatePanel } from "@/components/shared/StatePanel";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { exportLogsToCSV, exportToPDF } from "@/lib/export";
import { getReviewLogs, type ReviewLog, type ReviewLogFilters } from "@/lib/api";
import { toast } from "sonner";

type ClassFilter = "all" | "fake" | "genuine";

export default function AdminLogsPage() {
  const [logs, setLogs] = useState<ReviewLog[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState(false);
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState<ClassFilter>("all");
  const [categoryFilter, setCategoryFilter] = useState("all");
  const [sentimentFilter, setSentimentFilter] = useState("all");
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");
  const [offset, setOffset] = useState(50);
  const [hasMore, setHasMore] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);

  const filters: ReviewLogFilters = {
    search: search.trim() || undefined,
    dataset_label: filter === "all" ? undefined : filter === "fake" ? "CG" : "OR",
    category: categoryFilter === "all" ? undefined : categoryFilter,
    sentiment: sentimentFilter === "all" ? undefined : sentimentFilter as "Positive" | "Negative" | "Neutral",
    start_date: startDate || undefined,
    end_date: endDate || undefined,
  };

  useEffect(() => {
    let active = true;
    const timer = window.setTimeout(() => {
      setLoading(true);
      setLoadError(false);
      getReviewLogs(50, 0, filters)
        .then((rows) => { if (active) { setLogs(rows); setOffset(rows.length); setHasMore(rows.length === 50); } })
        .catch(() => { if (active) setLoadError(true); })
        .finally(() => { if (active) setLoading(false); });
    }, search.trim() ? 250 : 0);
    return () => { active = false; window.clearTimeout(timer); };
  // Keep the existing server-side filter contract and debounce only free-text search.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [filter, categoryFilter, sentimentFilter, search, startDate, endDate]);

  const loadOlder = async () => {
    setLoadingMore(true);
    try {
      const next = await getReviewLogs(50, offset, filters);
      setLogs((current) => [...current, ...next]);
      setOffset((current) => current + next.length);
      setHasMore(next.length === 50);
    } catch {
      toast.error("Could not load older analysis records.");
    } finally {
      setLoadingMore(false);
    }
  };

  const clearFilters = () => {
    setSearch(""); setFilter("all"); setCategoryFilter("all"); setSentimentFilter("all"); setStartDate(""); setEndDate("");
  };
  const hasActiveFilters = Boolean(search || filter !== "all" || categoryFilter !== "all" || sentimentFilter !== "all" || startDate || endDate);

  return (
    <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.22 }} className="space-y-6">
      <PageHeader
        eyebrow="Admin workspace"
        title="Review Logs"
        description="Search and filter stored review analyses. Results are loaded from the protected ReviewRisk API."
        actions={!loading && logs.length > 0 ? <>
          <Button variant="outline" size="sm" onClick={() => exportLogsToCSV(logs)}><Download className="mr-2 h-4 w-4" />CSV</Button>
          <Button variant="outline" size="sm" onClick={exportToPDF}><FileDown className="mr-2 h-4 w-4" />PDF</Button>
        </> : undefined}
      />

      {!loading && !loadError && logs.length > 0 && <section aria-label="Review history filters" className="glass-card grid gap-3 p-4 sm:grid-cols-2 xl:grid-cols-[minmax(220px,1fr)_repeat(3,minmax(145px,0.65fr))_repeat(2,minmax(135px,0.55fr))]">
        <div className="relative min-w-0 sm:col-span-2 xl:col-span-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input aria-label="Search review text" placeholder="Search reviews..." value={search} onChange={(event) => setSearch(event.target.value)} className="h-10 bg-background pl-9" />
        </div>
        <Select value={filter} onValueChange={(value) => setFilter(value as ClassFilter)}>
          <SelectTrigger aria-label="Filter by corpus class" className="h-10 bg-background"><Filter className="mr-2 h-4 w-4 text-muted-foreground" /><SelectValue /></SelectTrigger>
          <SelectContent><SelectItem value="all">All Reviews</SelectItem><SelectItem value="fake">CG · Computer Generated</SelectItem><SelectItem value="genuine">OR · Original Review</SelectItem></SelectContent>
        </Select>
        <Select value={categoryFilter} onValueChange={setCategoryFilter}>
          <SelectTrigger aria-label="Filter by category" className="h-10 bg-background"><SelectValue placeholder="Category" /></SelectTrigger>
          <SelectContent><SelectItem value="all">All Categories</SelectItem><SelectItem value="Electronics">Electronics</SelectItem><SelectItem value="Fashion">Fashion</SelectItem><SelectItem value="Food & Beverage">Food &amp; Beverage</SelectItem><SelectItem value="General">General</SelectItem></SelectContent>
        </Select>
        <Select value={sentimentFilter} onValueChange={setSentimentFilter}>
          <SelectTrigger aria-label="Filter by sentiment" className="h-10 bg-background"><SelectValue placeholder="All sentiments" /></SelectTrigger>
          <SelectContent><SelectItem value="all">All Sentiments</SelectItem><SelectItem value="Positive">Positive</SelectItem><SelectItem value="Neutral">Neutral</SelectItem><SelectItem value="Negative">Negative</SelectItem></SelectContent>
        </Select>
        <Input aria-label="Start date" type="date" value={startDate} onChange={(event) => setStartDate(event.target.value)} className="h-10 min-w-0 bg-background" />
        <Input aria-label="End date" type="date" value={endDate} onChange={(event) => setEndDate(event.target.value)} className="h-10 min-w-0 bg-background" />
        {hasActiveFilters && <Button type="button" variant="ghost" size="sm" onClick={clearFilters} className="justify-self-start sm:col-span-2 xl:col-span-full">Clear filters</Button>}
      </section>}

      {loading ? (
        <div role="status" aria-label="Loading review history" className="glass-card space-y-3 p-5"><div className="h-5 w-48 animate-pulse rounded bg-secondary" />{[0, 1, 2, 3].map((item) => <div key={item} className="h-12 animate-pulse rounded bg-secondary/70" />)}</div>
      ) : loadError ? (
        <StatePanel tone="error" icon={<FileText className="h-5 w-5" />} title="Review history could not be loaded" description="Check the API connection and admin session, then reload this page." />
      ) : logs.length === 0 ? (
        <StatePanel icon={<FileText className="h-5 w-5" />} title={hasActiveFilters ? "No reviews match these filters" : "No reviews stored yet"} description={hasActiveFilters ? "Try changing or clearing one or more filters." : "Analyze an individual review or upload a CSV to begin building review history."} action={hasActiveFilters ? <Button variant="outline" onClick={clearFilters}>Clear filters</Button> : undefined} />
      ) : (
        <>
          <section aria-label="Review history results" className="glass-card min-w-0 overflow-hidden">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border px-4 py-3 sm:px-5">
              <p className="text-sm font-medium">Stored analysis records</p>
              <p className="text-xs text-muted-foreground">Showing {logs.length} of {logs.length} loaded reviews</p>
            </div>
            <div className="overflow-x-auto">
              <Table>
                <TableHeader><TableRow>
                  <TableHead className="w-16">ID</TableHead><TableHead>Review text</TableHead><TableHead>Corpus class</TableHead><TableHead>Authenticity</TableHead><TableHead>Sentiment</TableHead><TableHead>Category</TableHead><TableHead>Model / batch</TableHead><TableHead className="text-right">Risk / confidence</TableHead>
                </TableRow></TableHeader>
                <TableBody>{logs.map((log) => {
                  const cg = log.prediction === "Fake Review";
                  return <TableRow key={log.id}>
                    <TableCell className="font-mono text-xs text-muted-foreground">{log.id}</TableCell>
                    <TableCell className="max-w-[250px] truncate text-sm" title={log.review_text}>{log.review_text}</TableCell>
                    <TableCell><span className={`inline-flex max-w-44 items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-medium ${cg ? "bg-destructive/10 text-destructive" : "bg-success/10 text-success"}`}>{cg ? <ShieldAlert className="h-3 w-3 shrink-0" /> : <ShieldCheck className="h-3 w-3 shrink-0" />}{cg ? "CG · Computer Generated" : "OR · Original Review"}</span></TableCell>
                    <TableCell className="text-sm">{log.authenticity || log.prediction}</TableCell><TableCell className="text-sm">{log.sentiment || "—"}</TableCell>
                    <TableCell className="text-sm"><span className="rounded-md bg-secondary px-2 py-1 text-xs text-muted-foreground">{log.category}</span></TableCell>
                    <TableCell className="text-xs text-muted-foreground"><div>{log.classifier || "legacy"}</div><div>{log.model_version || "version unavailable"}</div><div className="font-mono">{log.batch_id || "individual"}</div></TableCell>
                    <TableCell className="text-right font-mono text-xs tabular-nums">{log.risk_score != null ? `${log.risk_score.toFixed(1)}% risk · ` : ""}{log.confidence_percentage != null ? `${log.confidence_percentage.toFixed(1)}% confidence` : `${(log.fake_probability * 100).toFixed(1)}% CG`}</TableCell>
                  </TableRow>;
                })}</TableBody>
              </Table>
            </div>
            <p className="border-t border-border px-4 py-3 text-[11px] leading-5 text-muted-foreground sm:px-5">CG and OR are source-corpus labels; they do not prove fraud or authenticity. Risk score and model confidence are separate measures.</p>
          </section>
          {hasMore && <Button variant="outline" onClick={loadOlder} disabled={loadingMore} className="gap-2">{loadingMore && <Loader2 className="h-4 w-4 animate-spin" />}{loadingMore ? "Loading older analyses…" : "Load older analyses"}</Button>}
        </>
      )}
    </motion.div>
  );
}
