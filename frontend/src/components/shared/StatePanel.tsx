import type { ReactNode } from "react";

interface StatePanelProps {
  title: string;
  description?: string;
  icon?: ReactNode;
  action?: ReactNode;
  tone?: "default" | "error";
  className?: string;
}

export function StatePanel({ title, description, icon, action, tone = "default", className = "" }: StatePanelProps) {
  return (
    <div className={`glass-card flex min-h-44 flex-col items-center justify-center px-6 py-10 text-center ${className}`}>
      {icon && <div className={`mb-4 rounded-full p-3 ${tone === "error" ? "bg-destructive/10 text-destructive" : "bg-secondary text-muted-foreground"}`}>{icon}</div>}
      <h2 className={`text-base font-semibold ${tone === "error" ? "text-destructive" : "text-foreground"}`}>{title}</h2>
      {description && <p className="mt-2 max-w-xl text-sm leading-6 text-muted-foreground">{description}</p>}
      {action && <div className="mt-5">{action}</div>}
    </div>
  );
}
