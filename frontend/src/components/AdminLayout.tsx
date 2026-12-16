import { useState } from "react";
import { Navigate, Outlet, useLocation } from "react-router-dom";
import { Menu, ShieldCheck } from "lucide-react";
import { AdminSidebar } from "./AdminSidebar";
import { Button } from "@/components/ui/button";

const pageNames: Record<string, string> = {
  "/admin/dashboard": "Dashboard",
  "/admin/logs": "Review history",
};

export function AdminLayout() {
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const location = useLocation();
  const isAuth = Boolean(sessionStorage.getItem("adminToken"));
  if (!isAuth) return <Navigate to="/admin/login" replace />;

  return (
    <div className="flex min-h-screen bg-background">
      <AdminSidebar mobileOpen={mobileNavOpen} onClose={() => setMobileNavOpen(false)} />
      <div className="flex min-h-screen min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 flex h-[62px] items-center justify-between border-b border-border bg-background/95 px-4 backdrop-blur sm:px-6 md:hidden">
          <div className="flex items-center gap-2">
            <Button type="button" variant="outline" size="icon" aria-label="Open admin navigation" aria-expanded={mobileNavOpen} onClick={() => setMobileNavOpen(true)}>
              <Menu className="h-4 w-4" />
            </Button>
            <span className="flex items-center gap-2 text-sm font-semibold"><ShieldCheck className="h-4 w-4 text-primary" /> ReviewRisk</span>
          </div>
          <span className="text-sm text-muted-foreground">{pageNames[location.pathname] ?? "Admin"}</span>
        </header>
        <main className="min-w-0 flex-1 px-4 py-6 sm:px-6 sm:py-8 lg:px-9">
          <div className="mx-auto w-full max-w-[1500px]"><Outlet /></div>
        </main>
      </div>
    </div>
  );
}
