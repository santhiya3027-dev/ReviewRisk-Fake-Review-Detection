import { useMemo, useState } from "react";
import { AlertTriangle, CheckCircle2, ChevronLeft, ChevronRight, Download, FileText, Search } from "lucide-react";
import { StatCard } from "@/components/StatCard";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import type { CsvAnalysisResult } from "@/lib/api";
import { exportAnalysisResults } from "@/lib/export";

const PAGE_SIZE = 25;

export function CsvResults({ result }: { result: CsvAnalysisResult }) {
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(0);
  const filteredResults = useMemo(() => {
    const query = search.trim().toLocaleLowerCase();
    if (!query) return result.results.map((row, index) => ({ row, index }));
    return result.results.map((row, index) => ({ row, index })).filter(({ row }) =>
      [row.review, row.authenticity, row.dataset_label, row.sentiment, row.category]
        .some((value) => String(value ?? "").toLocaleLowerCase().includes(query)),
    );
  }, [result.results, search]);
  const pageCount = Math.max(1, Math.ceil(filteredResults.length / PAGE_SIZE));
  const currentPage = Math.min(page, pageCount - 1);
  const visibleRows = filteredResults.slice(currentPage * PAGE_SIZE, (currentPage + 1) * PAGE_SIZE);
  const classRows = [
    { name: "Computer Generated", value: result.fake_reviews, fill: "hsl(var(--chart-fake))" },
    { name: "Original Review", value: result.genuine_reviews, fill: "hsl(var(--chart-genuine))" },
  ];

  return (
    <section aria-label="CSV batch results" className="mt-8 space-y-5">
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard title="Total Reviews" value={result.total_reviews} subtitle="Rows analyzed in this batch" icon={FileText} />
        <StatCard title="CG · Computer Generated" value={result.fake_reviews} subtitle="Corpus class estimate" icon={AlertTriangle} color="destructive" />
        <StatCard title="OR · Original Review" value={result.genuine_reviews} subtitle="Corpus class estimate" icon={CheckCircle2} color="success" />
        <StatCard title="CG Class Rate" value={`${result.fake_percentage}%`} subtitle="Share assigned to CG class" icon={AlertTriangle} color="warning" />
      </div>

      <div className="flex flex-col gap-3 rounded-xl border border-border bg-card p-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="min-w-0">
          <p className="section-label">Batch completed</p>
          <p className="mt-1 break-all text-xs text-muted-foreground">Batch {result.batch_id} · CG and OR describe corpus classes, not proof of fraud or truth.</p>
        </div>
        <Button type="button" variant="outline" onClick={() => exportAnalysisResults(result.results)} className="shrink-0 gap-2">
          <Download className="h-4 w-4" />Download detailed CSV report
        </Button>
      </div>

      <div className="grid gap-4 lg:grid-cols-[minmax(0,1.25fr)_minmax(250px,0.75fr)]">
        <div className="glass-card p-5">
          <h2 className="text-sm font-semibold">Corpus class summary</h2>
          <p className="mt-1 text-xs text-muted-foreground">Model estimates across the uploaded batch.</p>
          <div className="mt-5 space-y-4">
            {classRows.map((item) => {
              const percentage = result.total_reviews > 0 ? (item.value / result.total_reviews) * 100 : 0;
              return (
                <div key={item.name}>
                  <div className="mb-1.5 flex items-center justify-between gap-3 text-sm"><span>{item.name}</span><span className="tabular-nums text-muted-foreground">{item.value.toLocaleString()} · {percentage.toFixed(1)}%</span></div>
                  <div className="h-2 overflow-hidden rounded-full bg-secondary"><div className="h-full rounded-full" style={{ width: `${percentage}%`, backgroundColor: item.fill }} /></div>
                </div>
              );
            })}
          </div>
        </div>
        <div className="glass-card p-5">
          <h2 className="text-sm font-semibold">Independent sentiment</h2>
          <p className="mt-1 text-xs text-muted-foreground">VADER output, separate from the authenticity estimate.</p>
          <div className="mt-4 grid grid-cols-3 gap-2">
            {(["Positive", "Negative", "Neutral"] as const).map((name) => (
              <div key={name} className="rounded-lg bg-secondary/70 p-3 text-center">
                <p className="text-xs text-muted-foreground">{name}</p>
                <p className="mt-1 text-lg font-semibold tabular-nums">{result.sentiment_counts[name] ?? 0}</p>
              </div>
            ))}
          </div>
          <p className="mt-4 text-xs leading-5 text-muted-foreground">Sentiment does not decide whether a review is computer generated or original.</p>
        </div>
      </div>

      <div className="glass-card overflow-hidden">
        <div className="flex flex-col gap-3 border-b border-border p-4 sm:flex-row sm:items-center sm:justify-between">
          <div><h2 className="text-base font-semibold">Row-level results</h2><p className="mt-1 text-xs text-muted-foreground">Showing {filteredResults.length.toLocaleString()} of {result.results.length.toLocaleString()} rows</p></div>
          <div className="relative w-full sm:max-w-xs">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <Input aria-label="Search batch results" placeholder="Search review results..." value={search} onChange={(event) => { setSearch(event.target.value); setPage(0); }} className="pl-9" />
          </div>
        </div>
        {visibleRows.length === 0 ? (
          <p className="px-5 py-10 text-center text-sm text-muted-foreground">No batch rows match that search.</p>
        ) : (
          <div className="overflow-x-auto">
            <Table>
              <TableHeader><TableRow><TableHead>#</TableHead><TableHead className="min-w-[260px]">Review text</TableHead><TableHead>Corpus class</TableHead><TableHead>Authenticity</TableHead><TableHead>Sentiment</TableHead><TableHead className="text-right">Risk / confidence</TableHead></TableRow></TableHeader>
              <TableBody>
                {visibleRows.map(({ row, index }) => (
                  <TableRow key={`${result.batch_id}-${index}`}>
                    <TableCell className="font-mono text-xs text-muted-foreground">{index + 1}</TableCell>
                    <TableCell className="max-w-[400px] whitespace-normal text-sm leading-5">{row.review}</TableCell>
                    <TableCell><span className="status-badge border-border bg-secondary text-foreground">{row.dataset_label} · {row.dataset_label_meaning}</span></TableCell>
                    <TableCell className="text-sm">{row.authenticity}</TableCell>
                    <TableCell className="text-sm">{row.sentiment}</TableCell>
                    <TableCell className="text-right text-xs tabular-nums">{row.risk_score.toFixed(1)} / {row.confidence_percentage.toFixed(1)}%</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        )}
        <div className="flex flex-col gap-3 border-t border-border p-4 sm:flex-row sm:items-center sm:justify-between">
          <p className="text-xs text-muted-foreground">Page {currentPage + 1} of {pageCount}</p>
          <div className="flex items-center gap-2">
            <Button type="button" size="sm" variant="outline" onClick={() => setPage((value) => Math.max(0, value - 1))} disabled={currentPage === 0} aria-label="Previous batch results page"><ChevronLeft className="mr-1 h-4 w-4" />Previous</Button>
            <Button type="button" size="sm" variant="outline" onClick={() => setPage((value) => Math.min(pageCount - 1, value + 1))} disabled={currentPage >= pageCount - 1} aria-label="Next batch results page">Next<ChevronRight className="ml-1 h-4 w-4" /></Button>
          </div>
        </div>
      </div>
    </section>
  );
}
