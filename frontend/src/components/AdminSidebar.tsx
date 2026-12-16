import { Link, useLocation, useNavigate } from "react-router-dom";
import { FileText, LayoutDashboard, LogOut, ShieldCheck, X } from "lucide-react";
import { logoutAdmin } from "@/lib/api";

const links = [
  { to: "/admin/dashboard", label: "Dashboard", icon: LayoutDashboard },
  { to: "/admin/logs", label: "Review Logs", icon: FileText },
];

interface AdminSidebarProps {
  mobileOpen: boolean;
  onClose: () => void;
}

export function AdminSidebar({ mobileOpen, onClose }: AdminSidebarProps) {
  const location = useLocation();
  const navigate = useNavigate();

  const handleLogout = async () => {
    try {
      await logoutAdmin();
    } finally {
      onClose();
      navigate("/admin/login", { replace: true });
    }
  };

  return (
    <>
      {mobileOpen && <button type="button" aria-label="Close admin navigation" className="fixed inset-0 z-40 bg-slate-950/45 md:hidden" onClick={onClose} />}
      <aside
        aria-label="Admin navigation"
        className={`admin-sidebar fixed inset-y-0 left-0 z-50 flex w-[min(82vw,280px)] flex-col border-r border-sidebar-border bg-sidebar text-sidebar-foreground shadow-xl transition-transform duration-200 md:static md:z-auto md:min-h-screen md:w-64 md:translate-x-0 md:shadow-none ${mobileOpen ? "translate-x-0" : "-translate-x-full md:translate-x-0"}`}
      >
        <div className="flex min-h-[76px] items-center justify-between border-b border-sidebar-border px-5">
          <Link to="/admin/dashboard" onClick={onClose} className="flex items-center gap-3 rounded-md">
            <span className="grid h-9 w-9 place-items-center rounded-xl bg-sidebar-primary text-sidebar-primary-foreground">
              <ShieldCheck className="h-5 w-5" />
            </span>
            <span>
              <span className="block text-base font-bold tracking-tight text-white">ReviewRisk</span>
              <span className="block text-xs text-sidebar-foreground/65">Admin workspace</span>
            </span>
          </Link>
          <button type="button" aria-label="Close admin navigation" onClick={onClose} className="rounded-md p-2 text-sidebar-foreground/75 hover:bg-sidebar-accent md:hidden">
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="px-5 pb-2 pt-6 text-[11px] font-semibold uppercase tracking-[0.14em] text-sidebar-foreground/50">Workspace</div>
        <nav className="flex-1 space-y-1 px-3 py-2">
          {links.map(({ to, label, icon: Icon }) => {
            const active = location.pathname === to;
            return (
              <Link
                key={to}
                to={to}
                onClick={onClose}
                aria-current={active ? "page" : undefined}
                className={`flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors ${
                  active ? "bg-sidebar-accent text-white shadow-sm" : "text-sidebar-foreground/75 hover:bg-sidebar-accent/70 hover:text-white"
                }`}
              >
                <Icon className={`h-4 w-4 ${active ? "text-sidebar-primary" : ""}`} />
                {label}
              </Link>
            );
          })}
        </nav>

        <div className="border-t border-sidebar-border p-3">
          <button
            type="button"
            onClick={handleLogout}
            className="flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium text-sidebar-foreground/75 transition-colors hover:bg-red-500/10 hover:text-red-200"
          >
            <LogOut className="h-4 w-4" />
            Logout
          </button>
          <p className="px-3 pt-2 text-[11px] leading-5 text-sidebar-foreground/45">ReviewRisk academic demonstration</p>
        </div>
      </aside>
    </>
  );
}
