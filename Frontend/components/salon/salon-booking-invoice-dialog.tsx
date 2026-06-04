"use client";

import { useState } from "react";
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { LoadingSpinner } from "@/components/ui/loading-spinner";
import {
  Download,
  MessageCircle,
  Printer,
  CheckCircle2,
  X,
  Calendar,
  Clock,
  User,
  Scissors,
  Banknote,
  CreditCard,
} from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { appointmentServicesSubtotal } from "@/lib/appointment-display";
import {
  downloadBookingInvoice,
  formatInvoiceDate,
  printBookingInvoice,
  shareBookingViaWhatsApp,
  paymentMethodLabel,
  type SalonInvoiceAppointment,
  type SalonInvoicePayment,
} from "@/lib/salon-invoice";
import { BOOKING_SOURCES } from "@/lib/salon-api";
import { cn } from "@/lib/utils";
import { SalonLogo, SalonReceiptHeader } from "@/components/salon/salon-brand-mark";

export type { SalonInvoicePayment };

interface SalonBookingInvoiceDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  appointment: SalonInvoiceAppointment | null;
  variant?: "booking" | "receipt" | "sale";
  payment?: SalonInvoicePayment;
}

function bookingSourceLabel(source?: string) {
  return BOOKING_SOURCES.find((b) => b.value === source)?.label ?? source;
}

export function SalonBookingInvoiceDialog({
  open,
  onOpenChange,
  appointment,
  variant = "booking",
  payment,
}: SalonBookingInvoiceDialogProps) {
  const { toast } = useToast();
  const [busy, setBusy] = useState<"print" | "whatsapp" | "download" | null>(null);

  if (!appointment) return null;

  const runPdfAction = async (
    key: "print" | "whatsapp" | "download",
    fn: () => Promise<void>
  ) => {
    setBusy(key);
    try {
      await fn();
    } catch (e) {
      if (e instanceof Error && e.name === "AbortError") return;
      toast({
        title: "Could not complete action",
        description: e instanceof Error ? e.message : "Please try again",
        variant: "destructive",
      });
    } finally {
      setBusy(null);
    }
  };

  const lines =
    appointment.appointment_services?.length
      ? appointment.appointment_services.map((l) => ({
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
  const isSale = appointment.document_kind === "sale" || variant === "sale";
  const isReceipt = isSale || variant === "receipt";
  const showPayment = Boolean(payment) || isSale;
  const timeLabel =
    appointment.start_time && appointment.end_time
      ? `${appointment.start_time} to ${appointment.end_time}`
      : appointment.start_time ?? "";

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        className="!flex max-h-[min(90dvh,640px)] w-[calc(100%-2rem)] max-w-[400px] flex-col gap-0 overflow-hidden rounded-2xl border border-slate-200/80 bg-slate-100 p-0 shadow-2xl sm:max-w-[420px] [&>button:last-child]:hidden"
      >
        <DialogTitle className="sr-only">
          {isSale ? "Sale receipt" : isReceipt ? "Payment receipt" : "Booking confirmation"} for{" "}
          {appointment.customer?.name}
        </DialogTitle>

        {/* Top bar */}
        <div className="flex shrink-0 items-center justify-between gap-3 border-b border-slate-200 bg-white px-4 py-3.5">
          <div className="flex min-w-0 items-center gap-3.5">
            <SalonLogo size="xs" className="shrink-0" />
            <div className="min-w-0">
              <p className="truncate text-sm font-bold text-slate-900">
                {isSale ? "Sale recorded" : isReceipt ? "Payment receipt" : "Booking confirmed"}
              </p>
              <p className="text-xs text-slate-500">
                {ref ? `Ref #${ref}` : "Ace Studios Salon"}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => onOpenChange(false)}
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-slate-400 transition-colors hover:bg-slate-100 hover:text-slate-700"
            aria-label="Close"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Receipt preview (matches PDF style) */}
        <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-3 py-3 sm:px-4">
          <div className="relative overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
            <div className="h-0.5 bg-slate-800" />

            <SalonReceiptHeader
              subtitle={
                isSale
                  ? "Official sale receipt"
                  : isReceipt
                    ? "Official payment receipt"
                    : "Appointment confirmation"
              }
            >
              <div className="mt-4 inline-flex items-center gap-1.5 rounded-md border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700">
                <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" />
                {appointment.customer?.name ?? "Client"}
              </div>
            </SalonReceiptHeader>

            <div className="grid grid-cols-2 gap-px bg-slate-100 text-sm">
              <div className="flex gap-2 bg-white p-3">
                <Calendar className="mt-0.5 h-4 w-4 shrink-0 text-slate-500" />
                <div className="min-w-0">
                  <p className="text-[10px] font-bold uppercase text-slate-400">
                    {isSale ? "Sale date" : "Date"}
                  </p>
                  <p className="text-xs font-semibold leading-snug text-slate-800">
                    {formatInvoiceDate(appointment.appointment_date)}
                  </p>
                </div>
              </div>
              {isSale ? (
                <div className="flex gap-2 bg-white p-3">
                  <CreditCard className="mt-0.5 h-4 w-4 shrink-0 text-slate-500" />
                  <div className="min-w-0">
                    <p className="text-[10px] font-bold uppercase text-slate-400">Payment</p>
                    <p className="text-xs font-semibold text-slate-800">
                      {paymentMethodLabel(
                        appointment.payment_method ?? payment?.method
                      )}
                    </p>
                  </div>
                </div>
              ) : (
                <div className="flex gap-2 bg-white p-3">
                  <Clock className="mt-0.5 h-4 w-4 shrink-0 text-slate-500" />
                  <div className="min-w-0">
                    <p className="text-[10px] font-bold uppercase text-slate-400">Time</p>
                    <p className="text-xs font-semibold text-slate-800">{timeLabel || "-"}</p>
                  </div>
                </div>
              )}
              <div className="flex gap-2 bg-white p-3">
                <Scissors className="mt-0.5 h-4 w-4 shrink-0 text-slate-500" />
                <div className="min-w-0">
                  <p className="text-[10px] font-bold uppercase text-slate-400">Staff</p>
                  <p className="truncate text-xs font-semibold text-slate-800">
                    {appointment.employee?.name ?? (isSale ? "Not specified" : "TBA")}
                  </p>
                </div>
              </div>
              {isSale ? (
                <div className="flex gap-2 bg-white p-3">
                  <Banknote className="mt-0.5 h-4 w-4 shrink-0 text-slate-500" />
                  <div className="min-w-0">
                    <p className="text-[10px] font-bold uppercase text-slate-400">Services</p>
                    <p className="text-xs font-semibold text-slate-800">{lines.length} item(s)</p>
                  </div>
                </div>
              ) : (
                <div className="flex gap-2 bg-white p-3">
                  <User className="mt-0.5 h-4 w-4 shrink-0 text-slate-500" />
                  <div className="min-w-0">
                    <p className="text-[10px] font-bold uppercase text-slate-400">Source</p>
                    <p className="text-xs font-semibold text-slate-800">
                      {bookingSourceLabel(appointment.booking_source)}
                    </p>
                  </div>
                </div>
              )}
            </div>

            <div className="px-4 py-3">
              <p className="mb-2 text-[10px] font-bold uppercase tracking-wider text-slate-500">
                Services
              </p>
              <div className="divide-y divide-slate-100 rounded-lg border border-slate-200">
                {lines.map((l, i) => (
                  <div
                    key={`${l.name}-${i}`}
                    className="flex items-center justify-between gap-2 px-3 py-2.5"
                  >
                    <span className="text-sm font-medium text-slate-800">{l.name}</span>
                    <span className="shrink-0 text-right text-xs text-slate-500">
                      {l.duration ? (
                        <span className="text-slate-400">{l.duration} min · </span>
                      ) : null}
                      <span className="font-semibold text-slate-700">
                        Rs {l.price.toLocaleString()}
                      </span>
                    </span>
                  </div>
                ))}
              </div>

              <div
                className={cn(
                  "mt-3 rounded-lg px-4 py-3",
                  showPayment ? "bg-slate-50" : "bg-slate-50/80"
                )}
              >
                {showPayment && payment ? (
                  <div className="space-y-1 text-sm">
                    <div className="flex justify-between text-slate-600">
                      <span>Subtotal</span>
                      <span>Rs {payment.subtotal.toLocaleString()}</span>
                    </div>
                    {payment.discount > 0 ? (
                      <div className="flex justify-between text-slate-600">
                        <span>Discount</span>
                        <span>- Rs {payment.discount.toLocaleString()}</span>
                      </div>
                    ) : null}
                    {payment.tip > 0 ? (
                      <div className="flex justify-between text-slate-600">
                        <span>Tip</span>
                        <span>Rs {payment.tip.toLocaleString()}</span>
                      </div>
                    ) : null}
                    <div className="flex justify-between border-t border-slate-200 pt-2 text-base font-semibold text-slate-900">
                      <span>Paid ({payment.method})</span>
                      <span>Rs {payment.total.toLocaleString()}</span>
                    </div>
                  </div>
                ) : (
                  <div className="flex items-center justify-between">
                    <span className="text-sm text-slate-500">Estimated total</span>
                    <span className="text-xl font-semibold text-slate-900">
                      Rs {subtotal.toLocaleString()}
                    </span>
                  </div>
                )}
              </div>

              {appointment.notes ? (
                <p className="mt-3 rounded-md bg-slate-50 px-3 py-2 text-xs text-slate-600">
                  <span className="font-semibold text-slate-700">Note: </span>
                  {appointment.notes}
                </p>
              ) : null}
            </div>

            <p className="border-t border-slate-100 px-4 py-2.5 text-center text-[10px] italic text-slate-400">
              Thank you for visiting Ace Studios Salon
            </p>
          </div>
        </div>

        {/* Actions */}
        <div className="shrink-0 space-y-2 border-t border-slate-200 bg-white px-4 py-3">
          <p className="text-center text-[11px] font-medium uppercase tracking-wide text-slate-400">
            Send receipt to client
          </p>
          <div className="flex gap-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={!!busy}
              className="h-10 flex-1 gap-1.5 rounded-lg text-xs font-semibold"
              onClick={() =>
                runPdfAction("print", () => printBookingInvoice(appointment, payment))
              }
            >
              {busy === "print" ? (
                <LoadingSpinner size="sm" />
              ) : (
                <Printer className="h-4 w-4" />
              )}
              Print
            </Button>
            <Button
              type="button"
              size="sm"
              disabled={!!busy}
              className="h-10 flex-1 gap-1.5 rounded-lg border-emerald-600 bg-emerald-600 text-xs font-semibold text-white hover:bg-emerald-700"
              onClick={() =>
                runPdfAction("whatsapp", async () => {
                  const result = await shareBookingViaWhatsApp(appointment, payment);
                  if (result === "downloaded") {
                    toast({
                      title: "PDF ready",
                      description: "Attach the downloaded PDF in WhatsApp.",
                    });
                  }
                })
              }
            >
              {busy === "whatsapp" ? (
                <LoadingSpinner size="sm" className="text-white" />
              ) : (
                <MessageCircle className="h-4 w-4" />
              )}
              WhatsApp
            </Button>
            <Button
              type="button"
              size="sm"
              disabled={!!busy}
              className="h-10 flex-1 gap-1.5 rounded-lg bg-slate-800 text-xs font-semibold hover:bg-slate-900"
              onClick={() =>
                runPdfAction("download", async () => {
                  await downloadBookingInvoice(appointment, payment);
                  toast({ title: "PDF saved" });
                })
              }
            >
              {busy === "download" ? (
                <LoadingSpinner size="sm" className="text-white" />
              ) : (
                <Download className="h-4 w-4" />
              )}
              PDF
            </Button>
          </div>
          <Button
            type="button"
            variant="ghost"
            className="h-9 w-full text-sm text-slate-500"
            onClick={() => onOpenChange(false)}
          >
            Close
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
