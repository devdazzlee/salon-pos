"use client";

import { STATUS_LABELS, type AppointmentStatus } from "@/lib/salon-api";
import { cn } from "@/lib/utils";

const STATUS_STYLE: Record<
  AppointmentStatus,
  { ring: string; bg: string; text: string; dot: string }
> = {
  SCHEDULED: {
    ring: "ring-blue-600/15",
    bg: "bg-blue-50",
    text: "text-blue-800",
    dot: "bg-blue-500",
  },
  IN_PROGRESS: {
    ring: "ring-amber-600/15",
    bg: "bg-amber-50",
    text: "text-amber-900",
    dot: "bg-amber-500",
  },
  COMPLETED: {
    ring: "ring-emerald-600/15",
    bg: "bg-emerald-50",
    text: "text-emerald-800",
    dot: "bg-emerald-500",
  },
  CANCELLED: {
    ring: "ring-slate-400/20",
    bg: "bg-slate-100",
    text: "text-slate-600",
    dot: "bg-slate-400",
  },
  NO_SHOW: {
    ring: "ring-red-600/15",
    bg: "bg-red-50",
    text: "text-red-800",
    dot: "bg-red-500",
  },
};

export function SalonAppointmentStatusPill({
  status,
  className,
}: {
  status: AppointmentStatus;
  className?: string;
}) {
  const s = STATUS_STYLE[status];
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-medium ring-1 ring-inset",
        s.bg,
        s.text,
        s.ring,
        className
      )}
    >
      <span className={cn("h-1.5 w-1.5 shrink-0 rounded-full", s.dot)} />
      {STATUS_LABELS[status]}
    </span>
  );
}
