"use client";

import { useEffect, useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { LoadingButton } from "@/components/ui/loading-button";
import { PageLoader } from "@/components/ui/page-loader";
import { useAsyncAction } from "@/hooks/use-async-action";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useToast } from "@/hooks/use-toast";
import { getApiErrorMessage } from "@/lib/api-error";
import { salonApi, STATUS_COLORS, STATUS_LABELS, unwrap, type AppointmentStatus } from "@/lib/salon-api";
import {
  appointmentServicesSubtotal,
  formatAppointmentServices,
} from "@/lib/appointment-display";
import type { SalonInvoiceAppointment } from "@/lib/salon-invoice";
import {
  SalonBookingInvoiceDialog,
  type SalonInvoicePayment,
} from "./salon-booking-invoice-dialog";
import { SalonPageLayout } from "./salon-page-layout";
import { CreditCard } from "lucide-react";

export function SalonCheckout() {
  const { toast } = useToast();
  const [appointments, setAppointments] = useState<any[]>([]);
  const [selected, setSelected] = useState<any>(null);
  const [discountType, setDiscountType] = useState<"flat" | "percent">("flat");
  const [discountValue, setDiscountValue] = useState("");
  const [tip, setTip] = useState("");
  const [paymentMethod, setPaymentMethod] = useState<"CASH" | "CARD" | "SPLIT">("CASH");
  const [cashAmount, setCashAmount] = useState(0);
  const [cardAmount, setCardAmount] = useState(0);
  const [loading, setLoading] = useState(true);
  const [startingId, setStartingId] = useState<string | null>(null);
  const [receiptOpen, setReceiptOpen] = useState(false);
  const [receiptAppt, setReceiptAppt] = useState<SalonInvoiceAppointment | null>(null);
  const [receiptPayment, setReceiptPayment] = useState<SalonInvoicePayment | null>(null);
  const checkoutAction = useAsyncAction();

  const today = new Date().toISOString().slice(0, 10);

  const load = async () => {
    setLoading(true);
    try {
      const res = await salonApi.appointments({ date: today });
      const all = unwrap(res) ?? [];
      setAppointments(
        all.filter(
          (a: any) => a.status === "IN_PROGRESS" || a.status === "SCHEDULED"
        )
      );
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  const subtotal = selected ? appointmentServicesSubtotal(selected) : 0;
  const discountNum = Number(discountValue) || 0;
  const tipNum = Number(tip) || 0;
  const discount =
    discountType === "percent"
      ? (subtotal * discountNum) / 100
      : discountNum;
  const total = Math.max(0, subtotal - discount + tipNum);

  useEffect(() => {
    if (paymentMethod === "CASH") {
      setCashAmount(total);
      setCardAmount(0);
    } else if (paymentMethod === "CARD") {
      setCardAmount(total);
      setCashAmount(0);
    }
  }, [total, paymentMethod]);

  const startService = async (id: string) => {
    if (startingId) return;
    setStartingId(id);
    try {
      await salonApi.updateStatus(id, "IN_PROGRESS");
      toast({ title: "Service in progress" });
      await load();
      setSelected((prev) =>
        prev?.id === id ? { ...prev, status: "IN_PROGRESS" } : prev
      );
    } catch (e) {
      toast({
        title: getApiErrorMessage(e, "Failed to start service"),
        variant: "destructive",
      });
    } finally {
      setStartingId(null);
    }
  };

  const completeCheckout = async () => {
    if (!selected) return;
    await checkoutAction.run(async () => {
      try {
        const res = await salonApi.checkout(selected.id, {
          discount_amount: discountType === "flat" ? discountNum : 0,
          discount_percent: discountType === "percent" ? discountNum : 0,
          tip_amount: tipNum,
          payment_method: paymentMethod,
          cash_amount: cashAmount,
          card_amount: cardAmount,
        });
        const paid = unwrap(res) as SalonInvoiceAppointment;
        setReceiptAppt(paid);
        setReceiptPayment({
          subtotal,
          discount,
          tip: tipNum,
          total,
          method: paymentMethod,
        });
        setReceiptOpen(true);
        toast({ title: "Payment recorded" });
        setSelected(null);
        setDiscountValue("");
        setTip("");
        await load();
      } catch (e) {
        toast({
          title: getApiErrorMessage(e, "Checkout failed"),
          variant: "destructive",
        });
      }
    });
  };

  const openReceiptPreview = () => {
    if (!selected) return;
    setReceiptAppt(selected);
    setReceiptPayment({
      subtotal,
      discount,
      tip: tipNum,
      total,
      method: paymentMethod,
    });
    setReceiptOpen(true);
  };

  return (
    <SalonPageLayout
      title="Checkout & Billing"
      description="Process payments, discounts, tips, and print receipts"
      icon={<CreditCard className="h-6 w-6" />}
    >
      {loading && appointments.length === 0 ? (
        <PageLoader message="Loading checkouts..." />
      ) : (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
          <div>
            <h2 className="mb-4 text-lg font-semibold text-gray-800">Pending today</h2>
            <div className="space-y-3">
              {appointments.map((a) => (
            <Card
              key={a.id}
              className={`cursor-pointer ${selected?.id === a.id ? "ring-2 ring-violet-500" : ""}`}
              onClick={() => setSelected(a)}
            >
              <CardContent className="p-4 flex justify-between items-center">
                <div>
                  <p className="font-medium">{a.customer?.name}</p>
                  <p className="text-sm text-gray-500">
                    {formatAppointmentServices(a)} · {a.employee?.name} · {a.start_time}
                  </p>
                </div>
                <div className="flex gap-2 items-center">
                  <Badge className={STATUS_COLORS[a.status as AppointmentStatus]}>
                    {STATUS_LABELS[a.status as AppointmentStatus]}
                  </Badge>
                  {a.status === "SCHEDULED" && (
                    <LoadingButton
                      size="sm"
                      loading={startingId === a.id}
                      loadingText="Starting..."
                      disabled={!!startingId && startingId !== a.id}
                      onClick={(e) => {
                        e.stopPropagation();
                        void startService(a.id);
                      }}
                    >
                      Start
                    </LoadingButton>
                  )}
                </div>
              </CardContent>
            </Card>
              ))}
              {appointments.length === 0 ? (
                <p className="text-gray-500">No pending checkouts for today.</p>
              ) : null}
            </div>
          </div>

          {selected ? (
            <Card>
          <CardHeader>
            <CardTitle>Bill: {selected.customer?.name}</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="text-sm space-y-1">
              <p>Services: {formatAppointmentServices(selected)}</p>
              <p>Price: Rs {subtotal.toLocaleString()}</p>
              <p>Staff: {selected.employee?.name}</p>
            </div>

            <div>
              <Label>Discount</Label>
              <div className="flex gap-2 mt-1">
                <Select
                  value={discountType}
                  onValueChange={(v) => setDiscountType(v as "flat" | "percent")}
                >
                  <SelectTrigger className="w-32">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="flat">Flat Rs</SelectItem>
                    <SelectItem value="percent">Percent %</SelectItem>
                  </SelectContent>
                </Select>
                <Input
                  type="text"
                  inputMode="decimal"
                  placeholder="0"
                  value={discountValue}
                  onChange={(e) => setDiscountValue(e.target.value)}
                />
              </div>
            </div>

            <div>
              <Label>Tip (for staff)</Label>
              <Input
                type="text"
                inputMode="decimal"
                placeholder="0"
                value={tip}
                onChange={(e) => setTip(e.target.value)}
              />
            </div>

            <div>
              <Label>Payment method</Label>
              <Select
                value={paymentMethod}
                onValueChange={(v) => setPaymentMethod(v as typeof paymentMethod)}
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="CASH">Cash</SelectItem>
                  <SelectItem value="CARD">Card</SelectItem>
                  <SelectItem value="SPLIT">Split</SelectItem>
                </SelectContent>
              </Select>
            </div>

            {paymentMethod === "SPLIT" && (
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <Label>Cash</Label>
                  <Input
                    type="number"
                    value={cashAmount}
                    onChange={(e) => setCashAmount(Number(e.target.value))}
                  />
                </div>
                <div>
                  <Label>Card</Label>
                  <Input
                    type="number"
                    value={cardAmount}
                    onChange={(e) => setCardAmount(Number(e.target.value))}
                  />
                </div>
              </div>
            )}

            <p className="text-xl font-bold">Total: Rs {total.toLocaleString()}</p>

            <div className="flex gap-2">
              <LoadingButton
                className="flex-1 bg-violet-600 hover:bg-violet-700"
                onClick={completeCheckout}
                loading={checkoutAction.loading}
                loadingText="Processing..."
              >
                Confirm Payment
              </LoadingButton>
              <Button variant="outline" onClick={openReceiptPreview}>
                Preview receipt
              </Button>
            </div>
          </CardContent>
            </Card>
          ) : null}
        </div>
      )}
      <SalonBookingInvoiceDialog
        open={receiptOpen}
        onOpenChange={(open) => {
          setReceiptOpen(open);
          if (!open) {
            setReceiptAppt(null);
            setReceiptPayment(null);
          }
        }}
        appointment={receiptAppt}
        variant="receipt"
        payment={receiptPayment ?? undefined}
      />
    </SalonPageLayout>
  );
}
