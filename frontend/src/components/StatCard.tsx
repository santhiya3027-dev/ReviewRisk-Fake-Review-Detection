import { motion } from "framer-motion";
import type { LucideIcon } from "lucide-react";

interface StatCardProps {
  title: string;
  value: string | number;
  subtitle?: string;
  icon: LucideIcon;
  trend?: "up" | "down" | "neutral";
  color?: "primary" | "success" | "destructive" | "warning";
}

const colorMap = {
  primary: "bg-accent text-accent-foreground",
  success: "bg-success/10 text-success",
  destructive: "bg-destructive/10 text-destructive",
  warning: "bg-warning/10 text-warning",
};

export function StatCard({ title, value, subtitle, icon: Icon, color = "primary" }: StatCardProps) {
  return (
    <motion.article
      initial={{ opacity: 0, y: 6 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.18 }}
      className="glass-card min-w-0 p-4 sm:p-5"
    >
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-xs font-medium leading-5 text-muted-foreground sm:text-sm">{title}</p>
          <p className="mt-2 break-words text-2xl font-semibold tracking-tight tabular-nums text-foreground sm:text-3xl">{value}</p>
          {subtitle && <p className="mt-1 text-xs leading-5 text-muted-foreground">{subtitle}</p>}
        </div>
        <span className={`rounded-lg p-2.5 ${colorMap[color]}`}><Icon className="h-4 w-4" aria-hidden="true" /></span>
      </div>
    </motion.article>
  );
}
