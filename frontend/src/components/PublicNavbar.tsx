import { useState } from "react";
import { Link, useLocation } from "react-router-dom";
import { Menu, ShieldCheck, X } from "lucide-react";
import { Button } from "@/components/ui/button";

const links = [
  { to: "/", label: "Home" },
  { to: "/detect", label: "Detect" },
  { to: "/csv-analyzer", label: "CSV Analyzer" },
  { to: "/demo-shop", label: "Demo Shop" },
  { to: "/admin/login", label: "Admin" },
];

export function PublicNavbar() {
  const location = useLocation();
  const [open, setOpen] = useState(false);

  const isActive = (to: string) => to === "/" ? location.pathname === "/" : location.pathname.startsWith(to);

  return (
    <header className="site-header fixed inset-x-0 top-0 z-50 border-b border-border/80 bg-background/95 backdrop-blur-lg">
      <nav aria-label="Main navigation" className="page-container flex h-[68px] items-center justify-between gap-5">
        <Link to="/" className="group inline-flex min-w-0 items-center gap-2.5 rounded-md" aria-label="ReviewRisk home">
          <span className="grid h-9 w-9 place-items-center rounded-xl bg-primary text-primary-foreground shadow-sm transition-transform group-hover:-rotate-3">
            <ShieldCheck className="h-5 w-5" aria-hidden="true" />
          </span>
          <span className="flex items-baseline gap-1.5 whitespace-nowrap">
            <span className="text-lg font-bold tracking-tight text-foreground">ReviewRisk</span>
            <span className="text-xs font-medium text-muted-foreground">AI</span>
          </span>
        </Link>

        <div className="hidden items-center gap-1 lg:flex">
          {links.map(({ to, label }) => (
            <Link
              key={to}
              to={to}
              aria-current={isActive(to) ? "page" : undefined}
              className={`rounded-lg px-3 py-2 text-sm font-medium transition-colors ${
                isActive(to) ? "bg-accent text-accent-foreground" : "text-muted-foreground hover:bg-secondary hover:text-foreground"
              }`}
            >
              {label}
            </Link>
          ))}
        </div>

        <div className="hidden lg:block">
          <Button asChild size="sm" className="shadow-sm">
            <Link to="/detect">Analyze a review</Link>
          </Button>
        </div>

        <Button
          type="button"
          variant="outline"
          size="icon"
          className="lg:hidden"
          aria-label={open ? "Close navigation menu" : "Open navigation menu"}
          aria-expanded={open}
          aria-controls="public-mobile-navigation"
          onClick={() => setOpen((current) => !current)}
        >
          {open ? <X className="h-4 w-4" /> : <Menu className="h-4 w-4" />}
        </Button>
      </nav>

      {open && (
        <div id="public-mobile-navigation" className="border-t border-border bg-background px-4 pb-4 pt-2 shadow-lg lg:hidden">
          <div className="mx-auto flex max-w-7xl flex-col gap-1">
            {links.map(({ to, label }) => (
              <Link
                key={to}
                to={to}
                aria-current={isActive(to) ? "page" : undefined}
                onClick={() => setOpen(false)}
                className={`rounded-lg px-3 py-2.5 text-sm font-medium transition-colors ${
                  isActive(to) ? "bg-accent text-accent-foreground" : "text-muted-foreground hover:bg-secondary hover:text-foreground"
                }`}
              >
                {label}
              </Link>
            ))}
            <Button asChild className="mt-2">
              <Link to="/detect" onClick={() => setOpen(false)}>Analyze a review</Link>
            </Button>
          </div>
        </div>
      )}
    </header>
  );
}
