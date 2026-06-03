"use client";

import type { ReactNode } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { cn } from "@/lib/utils";

/** Primary action button — use on all main CTAs */
export const salonBtnPrimary =
  "bg-violet-600 hover:bg-violet-700 text-white shadow-sm";

export function SalonStatCard({
  label,
  value,
  icon,
  tone = "violet",
  onClick,
}: {
  label: string;
  value: ReactNode;
  icon: ReactNode;
  tone?: "violet" | "blue" | "amber" | "emerald" | "slate";
  onClick?: () => void;
}) {
  const tones = {
    violet: "border-violet-200/80 bg-gradient-to-br from-violet-50 to-white",
    blue: "border-blue-200/80 bg-gradient-to-br from-blue-50 to-white",
    amber: "border-amber-200/80 bg-gradient-to-br from-amber-50 to-white",
    emerald: "border-emerald-200/80 bg-gradient-to-br from-emerald-50 to-white",
    slate: "border-slate-200/80 bg-gradient-to-br from-slate-50 to-white",
  };
  const iconTones = {
    violet: "bg-violet-100 text-violet-700",
    blue: "bg-blue-100 text-blue-700",
    amber: "bg-amber-100 text-amber-700",
    emerald: "bg-emerald-100 text-emerald-700",
    slate: "bg-slate-100 text-slate-700",
  };

  return (
    <Card
      className={cn(
        "rounded-xl border shadow-sm transition-shadow",
        tones[tone],
        onClick && "cursor-pointer hover:shadow-md"
      )}
      onClick={onClick}
    >
      <CardContent className="p-5">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <p className="text-sm font-medium text-slate-600">{label}</p>
            <p className="mt-2 text-2xl font-bold tracking-tight text-slate-900">{value}</p>
          </div>
          <div
            className={cn(
              "flex h-10 w-10 shrink-0 items-center justify-center rounded-lg",
              iconTones[tone]
            )}
          >
            {icon}
          </div>
        </div>
      </CardContent>
    </Card>
  );
}

export function SalonSectionCard({
  title,
  description,
  actions,
  children,
  className,
  bodyClassName,
}: {
  title?: string;
  description?: string;
  actions?: ReactNode;
  children: ReactNode;
  className?: string;
  bodyClassName?: string;
}) {
  return (
    <Card
      className={cn(
        "overflow-hidden rounded-xl border border-slate-200/90 bg-white shadow-sm",
        className
      )}
    >
      {(title || actions) && (
        <CardHeader className="border-b border-slate-100 bg-slate-50/50 px-6 py-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              {title && (
                <CardTitle className="text-base font-semibold text-slate-900">{title}</CardTitle>
              )}
              {description && (
                <p className="mt-0.5 text-sm text-slate-500">{description}</p>
              )}
            </div>
            {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
          </div>
        </CardHeader>
      )}
      <CardContent className={cn("p-0", bodyClassName)}>{children}</CardContent>
    </Card>
  );
}

export function SalonFilterBar({
  children,
  className,
}: {
  children: ReactNode;
  className?: string;
}) {
  return (
    <div
      className={cn(
        "flex flex-col gap-4 border-b border-slate-100 bg-white px-6 py-4 sm:flex-row sm:flex-wrap sm:items-end",
        className
      )}
    >
      {children}
    </div>
  );
}

export function SalonEmptyState({
  title,
  description,
  action,
}: {
  title: string;
  description?: string;
  action?: ReactNode;
}) {
  return (
    <div className="flex flex-col items-center justify-center px-6 py-16 text-center">
      <p className="text-base font-medium text-slate-800">{title}</p>
      {description && <p className="mt-1 max-w-sm text-sm text-slate-500">{description}</p>}
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}

export function SalonTableWrap({ children }: { children: ReactNode }) {
  return <div className="salon-data-table overflow-x-auto">{children}</div>;
}
