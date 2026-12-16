import { ArrowLeft, House, SearchX, ShieldCheck } from "lucide-react";
import { Link, useLocation } from "react-router-dom";
import { Button } from "@/components/ui/button";

export default function NotFound() {
  const location = useLocation();

  return (
    <main className="relative flex min-h-screen items-center justify-center overflow-hidden bg-background px-4 py-12">
      <div aria-hidden="true" className="pointer-events-none absolute inset-0 dot-grid opacity-40" />
      <section className="glass-card relative w-full max-w-xl p-7 text-center sm:p-10">
        <Link to="/" className="mb-10 inline-flex items-center gap-2 text-sm font-semibold text-foreground"><ShieldCheck className="h-5 w-5 text-primary" />ReviewRisk</Link>
        <span className="mx-auto mt-4 grid h-14 w-14 place-items-center rounded-2xl bg-accent text-accent-foreground"><SearchX className="h-7 w-7" /></span>
        <p className="section-label mt-5">404 · Page not found</p>
        <h1 className="mt-2 text-3xl font-semibold tracking-tight">We could not find that page</h1>
        <p className="mx-auto mt-3 max-w-md text-sm leading-6 text-muted-foreground">The address may be incorrect, or the page may have moved. Check the URL and return to the ReviewRisk workspace.</p>
        <p className="mt-4 break-all font-mono text-xs text-muted-foreground">{location.pathname}</p>
        <div className="mt-7 flex flex-col justify-center gap-2 sm:flex-row">
          <Button asChild><Link to="/"><House className="mr-2 h-4 w-4" />Go to home</Link></Button>
          <Button asChild variant="outline"><Link to="/detect"><ArrowLeft className="mr-2 h-4 w-4" />Review detector</Link></Button>
        </div>
      </section>
    </main>
  );
}
