"use client";

import type { ComponentType, ReactNode } from "react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { LoadingButton } from "@/components/ui/loading-button";
import { Separator } from "@/components/ui/separator";
import {
  salonApi,
  BOOKING_SOURCES,
  STATUS_COLORS,
  STATUS_LABELS,
  type AppointmentStatus,
} from "@/lib/salon-api";
import {
  appointmentServicesSubtotal,
  formatAppointmentServices,
} from "@/lib/appointment-display";
import {
  Calendar,
  Clock,
  User,
  Scissors,
  Phone,
  FileText,
  Play,
  CheckCircle2,
  UserX,
  Pencil,
} from "lucide-react";
import { cn } from "@/lib/utils";

function bookingSourceLabel(source?: string) {
  return BOOKING_SOURCES.find((b) => b.value === source)?.label ?? source ?? "-";
}

function formatApptDate(d: string) {
  try {
    return new Date(d).toLocaleDateString(undefined, {
      weekday: "long",
      year: "numeric",
      month: "long",
      day: "numeric",
    });
  } catch {
    return d;
  }
}

function DetailRow({
  icon: Icon,
  label,
  value,
}: {
  icon: ComponentType<{ className?: string }>;
  label: string;
  value: ReactNode;
}) {
  return (
    <div className="flex gap-3">
      <Icon className="mt-0.5 h-4 w-4 shrink-0 text-slate-400" />
      <div className="min-w-0 flex-1">
        <p className="text-[11px] font-medium uppercase tracking-wide text-slate-500">
          {label}
        </p>
        <p className="mt-0.5 text-sm font-medium text-slate-900">{value}</p>
      </div>
    </div>
  );
}

export type AppointmentActionKey =
  | "start"
  | "complete"
  | "no_show"
  | "cancel"
  | "edit";

export interface SalonAppointmentDetailDialogProps {
  appointment: any | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  pendingAction?: AppointmentActionKey | null;
  onStart?: () => void;
  onComplete?: () => void;
  onNoShow?: () => void;
  onEdit?: () => void;
  onCancel?: () => void;
}

export function SalonAppointmentDetailDialog({
  appointment,
  open,
  onOpenChange,
  pendingAction,
  onStart,
  onComplete,
  onNoShow,
  onEdit,
  onCancel,
}: SalonAppointmentDetailDialogProps) {
  if (!appointment) return null;

  const status = appointment.status as AppointmentStatus;
  const phone =
    appointment.customer?.phone_number ||
    appointment.customer?.mobile_number ||
    "-";
  const lines =
    appointment.appointment_services?.length > 0
      ? appointment.appointment_services.map((l: any) => ({
          name: l.service?.name ?? "Service",
          duration: l.duration_minutes,
          price: Number(l.price ?? l.service?.price ?? 0),
        }))
      : appointment.service?.name
        ? [
            {
              name: appointment.service.name,
              duration: appointment.duration_minutes,
              price: Number(appointment.service.price ?? 0),
            },
          ]
        : [];
  const subtotal = appointmentServicesSubtotal(appointment);
  const ref = appointment.id?.slice(0, 8).toUpperCase();
  const busy = Boolean(pendingAction);
  const canChange = status !== "COMPLETED" && status !== "CANCELLED";

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90dvh] max-w-lg overflow-y-auto">
        <DialogHeader>
          <div className="flex items-start justify-between gap-3 pr-6">
            <div>
              <DialogTitle className="text-lg">Appointment details</DialogTitle>
              {ref ? (
                <p className="mt-1 text-xs text-slate-500">Reference #{ref}</p>
              ) : null}
            </div>
            <Badge className={cn("shrink-0", STATUS_COLORS[status])}>
              {STATUS_LABELS[status]}
            </Badge>
          </div>
        </DialogHeader>

        <div className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <DetailRow icon={User} label="Client" value={appointment.customer?.name ?? "-"} />
            <DetailRow icon={Phone} label="Phone" value={phone} />
            <DetailRow icon={Calendar} label="Date" value={formatApptDate(appointment.appointment_date)} />
            <DetailRow
              icon={Clock}
              label="Time"
              value={`${appointment.start_time} – ${appointment.end_time}`}
            />
            <DetailRow icon={Scissors} label="Staff" value={appointment.employee?.name ?? "-"} />
            <DetailRow
              icon={FileText}
              label="Booking source"
              value={bookingSourceLabel(appointment.booking_source)}
            />
          </div>

          <Separator />

          <div>
            <p className="mb-2 text-[11px] font-medium uppercase tracking-wide text-slate-500">
              Services
            </p>
            <ul className="divide-y divide-slate-100 rounded-lg border border-slate-200">
              {lines.length === 0 ? (
                <li className="px-3 py-2 text-sm text-slate-500">
                  {formatAppointmentServices(appointment)}
                </li>
              ) : (
                lines.map((line: { name: string; duration?: number; price: number }, i: number) => (
                  <li
                    key={i}
                    className="flex items-center justify-between gap-2 px-3 py-2.5 text-sm"
                  >
                    <span className="font-medium text-slate-800">{line.name}</span>
                    <span className="shrink-0 text-slate-600">
                      {line.duration ? `${line.duration} min · ` : ""}
                      Rs {line.price.toLocaleString()}
                    </span>
                  </li>
                ))
              )}
            </ul>
            <p className="mt-2 text-right text-sm font-semibold text-slate-900">
              Estimated total: Rs {subtotal.toLocaleString()}
            </p>
          </div>

          {appointment.notes ? (
            <div className="rounded-lg bg-slate-50 px-3 py-2.5 text-sm text-slate-700">
              <span className="font-medium text-slate-800">Notes: </span>
              {appointment.notes}
            </div>
          ) : null}

          {canChange ? (
            <>
              <Separator />
              <p className="text-xs font-medium uppercase tracking-wide text-slate-500">
                Update status
              </p>
              <div className="flex flex-wrap gap-2">
                {status === "SCHEDULED" && onStart ? (
                  <LoadingButton
                    size="sm"
                    loading={pendingAction === "start"}
                    loadingText="Starting..."
                    disabled={busy && pendingAction !== "start"}
                    onClick={onStart}
                  >
                    <Play className="mr-1.5 h-3.5 w-3.5" />
                    Start service
                  </LoadingButton>
                ) : null}
                {status === "IN_PROGRESS" && onComplete ? (
                  <LoadingButton
                    size="sm"
                    loading={pendingAction === "complete"}
                    loadingText="Saving..."
                    disabled={busy && pendingAction !== "complete"}
                    onClick={onComplete}
                  >
                    <CheckCircle2 className="mr-1.5 h-3.5 w-3.5" />
                    Mark complete
                  </LoadingButton>
                ) : null}
                {status === "SCHEDULED" && onNoShow ? (
                  <LoadingButton
                    size="sm"
                    variant="outline"
                    loading={pendingAction === "no_show"}
                    loadingText="Updating..."
                    disabled={busy && pendingAction !== "no_show"}
                    onClick={onNoShow}
                  >
                    <UserX className="mr-1.5 h-3.5 w-3.5" />
                    No show
                  </LoadingButton>
                ) : null}
                {onEdit ? (
                  <Button
                    size="sm"
                    variant="outline"
                    disabled={busy}
                    onClick={onEdit}
                  >
                    <Pencil className="mr-1.5 h-3.5 w-3.5" />
                    Edit
                  </Button>
                ) : null}
                {onCancel ? (
                  <Button
                    size="sm"
                    variant="outline"
                    className="text-red-600 hover:bg-red-50 hover:text-red-700"
                    disabled={busy}
                    onClick={onCancel}
                  >
                    Cancel appointment
                  </Button>
                ) : null}
              </div>
            </>
          ) : (
            <p className="text-sm text-slate-500">
              This appointment is {STATUS_LABELS[status].toLowerCase()}. No status changes
              available.
            </p>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
