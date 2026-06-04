"use client";

import { useEffect, useMemo, useState } from "react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Button } from "@/components/ui/button";
import { LoadingButton } from "@/components/ui/loading-button";
import { LoadingSpinner } from "@/components/ui/loading-spinner";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useToast } from "@/hooks/use-toast";
import { useAsyncAction } from "@/hooks/use-async-action";
import { DatePicker } from "@/components/ui/date-picker";
import { format, parseISO } from "date-fns";
import { getApiErrorMessage } from "@/lib/api-error";
import { invalidateSalonClientsCache } from "@/hooks/use-salon-clients";
import { salonApi, unwrap } from "@/lib/salon-api";
import { SalonPageLayout } from "./salon-page-layout";
import { ClientSearchCombobox } from "./client-search-combobox";
import { Banknote, Plus, UserPlus, X } from "lucide-react";
import { SalonBookingInvoiceDialog } from "./salon-booking-invoice-dialog";
import {
  receiptFromSaleBatch,
  type SalonInvoiceAppointment,
  type SalonInvoicePayment,
  type SalonSaleBatchResult,
} from "@/lib/salon-invoice";

type SaleLine = {
  key: string;
  service_id: string;
  amount: string;
};

type SaleFormInput = {
  customer_id: string;
  client_name: string;
  client_phone: string;
  lines: SaleLine[];
  pick_service_id: string;
  employee_id: string;
  tip_amount: string;
  payment_method: "CASH" | "CARD" | "SPLIT";
  cash_amount: string;
  card_amount: string;
  notes: string;
  sale_date: string;
};

function defaultSaleForm(): SaleFormInput {
  return {
    customer_id: "",
    client_name: "",
    client_phone: "",
    lines: [],
    pick_service_id: "",
    employee_id: "",
    tip_amount: "",
    payment_method: "CASH",
    cash_amount: "",
    card_amount: "",
    notes: "",
    sale_date: new Date().toISOString().slice(0, 10),
  };
}

function parseMoney(value: string): number {
  const trimmed = value.trim();
  if (trimmed === "") return 0;
  const n = Number(trimmed);
  return Number.isFinite(n) ? n : Number.NaN;
}

function newLineKey() {
  return `line-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

export function SalonNewSale() {
  const { toast } = useToast();
  const submitAction = useAsyncAction();
  const createClientAction = useAsyncAction();
  const [services, setServices] = useState<any[]>([]);
  const [staff, setStaff] = useState<any[]>([]);
  const [bootLoading, setBootLoading] = useState(true);
  const [clientsRefreshToken, setClientsRefreshToken] = useState(0);
  const [form, setForm] = useState<SaleFormInput>(defaultSaleForm);
  const [receiptOpen, setReceiptOpen] = useState(false);
  const [receiptAppointment, setReceiptAppointment] =
    useState<SalonInvoiceAppointment | null>(null);
  const [receiptPayment, setReceiptPayment] = useState<SalonInvoicePayment | null>(null);

  useEffect(() => {
    Promise.all([salonApi.services(), salonApi.staff()])
      .then(([sRes, stRes]) => {
        setServices(unwrap(sRes) ?? []);
        setStaff(unwrap(stRes) ?? []);
      })
      .catch((e) => {
        toast({
          title: getApiErrorMessage(e, "Failed to load sale form data"),
          variant: "destructive",
        });
      })
      .finally(() => setBootLoading(false));
  }, [toast]);

  const serviceById = useMemo(
    () => new Map(services.map((s) => [s.id, s])),
    [services]
  );

  const lineDetails = form.lines.map((line) => {
    const svc = serviceById.get(line.service_id);
    return {
      ...line,
      name: svc?.name ?? "Service",
      catalogPrice: svc ? Number(svc.price) : 0,
      amountNum: parseMoney(line.amount),
    };
  });

  const servicesSubtotal = lineDetails.reduce(
    (sum, l) => sum + (Number.isFinite(l.amountNum) ? l.amountNum : 0),
    0
  );

  const tipNum = parseMoney(form.tip_amount);
  const tip = Number.isFinite(tipNum) && tipNum >= 0 ? tipNum : 0;
  const grandTotal = servicesSubtotal + tip;

  useEffect(() => {
    const totalStr = grandTotal > 0 ? String(grandTotal) : "";
    if (form.payment_method === "CASH") {
      setForm((f) => ({ ...f, cash_amount: totalStr, card_amount: "" }));
    } else if (form.payment_method === "CARD") {
      setForm((f) => ({ ...f, card_amount: totalStr, cash_amount: "" }));
    }
  }, [grandTotal, form.payment_method]);

  const addService = (serviceId: string) => {
    if (!serviceId || form.lines.some((l) => l.service_id === serviceId)) return;
    const svc = serviceById.get(serviceId);
    setForm((f) => ({
      ...f,
      pick_service_id: "",
      lines: [
        ...f.lines,
        {
          key: newLineKey(),
          service_id: serviceId,
          amount: svc ? String(svc.price) : "",
        },
      ],
    }));
  };

  const removeLine = (key: string) => {
    setForm((f) => ({ ...f, lines: f.lines.filter((l) => l.key !== key) }));
  };

  const updateLineAmount = (key: string, amount: string) => {
    setForm((f) => ({
      ...f,
      lines: f.lines.map((l) => (l.key === key ? { ...l, amount } : l)),
    }));
  };

  const createNewClient = async () => {
    if (!form.client_name.trim()) {
      toast({ title: "Enter client name", variant: "destructive" });
      return;
    }
    await createClientAction.run(async () => {
      try {
        const res = await salonApi.createClient({
          name: form.client_name,
          phone_number: form.client_phone,
        });
        const c = unwrap(res);
        invalidateSalonClientsCache();
        setClientsRefreshToken((t) => t + 1);
        setForm((f) => ({
          ...f,
          customer_id: c.id,
          client_name: c.name ?? f.client_name,
          client_phone: c.phone_number || f.client_phone,
        }));
        toast({ title: "Client created" });
      } catch (e) {
        toast({
          title: getApiErrorMessage(e, "Failed to create client"),
          variant: "destructive",
        });
        throw e;
      }
    });
  };

  const submit = async () => {
    if (submitAction.loading) return;

    if (!form.customer_id) {
      toast({ title: "Select or create a client", variant: "destructive" });
      return;
    }
    if (!form.lines.length) {
      toast({ title: "Add at least one service", variant: "destructive" });
      return;
    }

    for (const line of lineDetails) {
      if (!Number.isFinite(line.amountNum) || line.amountNum <= 0) {
        toast({
          title: `Enter a valid price for ${line.name}`,
          variant: "destructive",
        });
        return;
      }
    }

    const cash = parseMoney(form.cash_amount);
    const card = parseMoney(form.card_amount);

    await submitAction.run(async () => {
      try {
        const payload = {
          customer_id: form.customer_id,
          items: lineDetails.map((l) => ({
            service_id: l.service_id,
            amount: l.amountNum,
          })),
          employee_id: form.employee_id || undefined,
          tip_amount: tip,
          payment_method: form.payment_method,
          cash_amount: Number.isFinite(cash) ? cash : 0,
          card_amount: Number.isFinite(card) ? card : 0,
          notes: form.notes.trim() || undefined,
          sale_date: form.sale_date,
        };

        const res = await salonApi.createSale(payload);
        const raw = unwrap(res) as SalonSaleBatchResult & {
          id?: string;
          service_id?: string;
          service?: { name?: string; price?: unknown };
          amount?: unknown;
          customer?: SalonInvoiceAppointment["customer"];
          employee?: { name?: string };
          sale_date?: string;
        };

        let batch: SalonSaleBatchResult | null = null;
        if (raw?.sale_group_id && Array.isArray(raw.items)) {
          batch = raw;
        } else if (raw?.id && raw?.service_id) {
          batch = {
            sale_group_id: raw.id,
            items: [
              {
                service_id: raw.service_id,
                service: raw.service,
                amount: Number(raw.amount ?? amountNum),
              },
            ],
            subtotal: Number(raw.amount ?? amountNum),
            tip_amount: tip,
            total_paid: Number(raw.amount ?? amountNum) + tip,
            customer: raw.customer,
            employee: raw.employee,
            payment_method: form.payment_method,
            sale_date: raw.sale_date ?? form.sale_date,
          };
        }

        if (batch) {
          const { appointment, payment: receiptPay } = receiptFromSaleBatch(
            batch,
            form.notes.trim() || undefined
          );
          setReceiptAppointment({
            ...appointment,
            customer:
              appointment.customer ??
              ({
                name: form.client_name,
                phone_number: form.client_phone,
              } as SalonInvoiceAppointment["customer"]),
          });
          setReceiptPayment(receiptPay);
          setReceiptOpen(true);
        } else {
          toast({ title: "Sale recorded" });
        }

        setForm(defaultSaleForm());
      } catch (e) {
        toast({
          title: getApiErrorMessage(e, "Failed to record sale"),
          variant: "destructive",
        });
      }
    });
  };

  if (bootLoading) {
    return (
      <SalonPageLayout
        title="New Sale"
        description="Record payment received from client"
        icon={<Banknote className="h-6 w-6" />}
      >
        <div className="flex items-center justify-center gap-2 py-16 text-gray-500">
          <LoadingSpinner />
          Loading...
        </div>
      </SalonPageLayout>
    );
  }

  return (
    <SalonPageLayout
      title="New Sale"
      description="Record services and payment for a client visit"
      icon={<Banknote className="h-6 w-6" />}
    >
      <div className="mx-auto grid max-w-5xl grid-cols-1 gap-6 lg:grid-cols-5">
        <Card className="shadow-sm lg:col-span-2">
          <CardHeader className="border-b bg-gray-50/50 pb-4">
            <CardTitle className="text-lg">Client</CardTitle>
            <CardDescription>Who paid for this visit?</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4 pt-5">
            <ClientSearchCombobox
              refreshToken={clientsRefreshToken}
              selectedId={form.customer_id}
              selectedName={form.client_name}
              selectedPhone={form.client_phone}
              onSelect={(c) =>
                setForm((f) => ({
                  ...f,
                  customer_id: c.id,
                  client_name: c.name ?? "",
                  client_phone: c.phone_number || c.mobile_number || "",
                }))
              }
            />
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div className="space-y-2">
                <Label>New client name</Label>
                <Input
                  value={form.client_name}
                  onChange={(e) =>
                    setForm((f) => ({ ...f, client_name: e.target.value, customer_id: "" }))
                  }
                />
              </div>
              <div className="space-y-2">
                <Label>Phone</Label>
                <Input
                  value={form.client_phone}
                  onChange={(e) => setForm((f) => ({ ...f, client_phone: e.target.value }))}
                />
              </div>
            </div>
            <LoadingButton
              variant="outline"
              className="w-full sm:w-auto"
              onClick={createNewClient}
              loading={createClientAction.loading}
              loadingText="Creating..."
            >
              <UserPlus className="mr-2 h-4 w-4" />
              Create client
            </LoadingButton>
          </CardContent>
        </Card>

        <Card className="shadow-sm lg:col-span-3">
          <CardHeader className="border-b bg-gray-50/50 pb-4">
            <CardTitle className="text-lg">Sale details</CardTitle>
            <CardDescription>Add every service the client paid for</CardDescription>
          </CardHeader>
          <CardContent className="space-y-5 pt-5">
            <div className="space-y-3">
              <Label>Services *</Label>
              <div className="flex flex-col gap-2 sm:flex-row">
                <Select
                  value={form.pick_service_id}
                  onValueChange={(v) => setForm((f) => ({ ...f, pick_service_id: v }))}
                >
                  <SelectTrigger className="flex-1">
                    <SelectValue placeholder="Choose a service to add" />
                  </SelectTrigger>
                  <SelectContent>
                    {services
                      .filter((s) => !form.lines.some((l) => l.service_id === s.id))
                      .map((s) => (
                        <SelectItem key={s.id} value={s.id}>
                          {s.name} · Rs {Number(s.price).toLocaleString()}
                        </SelectItem>
                      ))}
                  </SelectContent>
                </Select>
                <Button
                  type="button"
                  variant="outline"
                  className="shrink-0"
                  disabled={!form.pick_service_id}
                  onClick={() => addService(form.pick_service_id)}
                >
                  <Plus className="mr-2 h-4 w-4" />
                  Add
                </Button>
              </div>

              {lineDetails.length === 0 ? (
                <p className="rounded-lg border border-dashed border-amber-200 bg-amber-50/80 px-3 py-4 text-sm text-amber-800">
                  Add one or more services (e.g. haircut + color + manicure).
                </p>
              ) : (
                <ul className="divide-y overflow-hidden rounded-xl border border-violet-100 bg-white">
                  {lineDetails.map((line) => (
                    <li
                      key={line.key}
                      className="flex flex-wrap items-center gap-3 px-3 py-3 sm:flex-nowrap"
                    >
                      <div className="min-w-0 flex-1">
                        <p className="font-medium text-slate-900">{line.name}</p>
                        <p className="text-xs text-slate-500">
                          List price Rs {line.catalogPrice.toLocaleString()}
                        </p>
                      </div>
                      <div className="w-full space-y-1 sm:w-32">
                        <Label className="text-[10px] uppercase text-slate-400">
                          Charged (Rs)
                        </Label>
                        <Input
                          type="text"
                          inputMode="decimal"
                          className="h-9"
                          value={line.amount}
                          onChange={(e) => updateLineAmount(line.key, e.target.value)}
                        />
                      </div>
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        className="shrink-0 text-slate-400 hover:text-red-600"
                        onClick={() => removeLine(line.key)}
                        aria-label={`Remove ${line.name}`}
                      >
                        <X className="h-4 w-4" />
                      </Button>
                    </li>
                  ))}
                </ul>
              )}
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div className="space-y-2">
                <Label>Staff (optional)</Label>
                <Select
                  value={form.employee_id || "none"}
                  onValueChange={(v) =>
                    setForm((f) => ({ ...f, employee_id: v === "none" ? "" : v }))
                  }
                >
                  <SelectTrigger>
                    <SelectValue placeholder="Select staff" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="none">Not specified</SelectItem>
                    {staff.map((s) => (
                      <SelectItem key={s.id} value={s.id}>
                        {s.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-2">
                <Label>Tip (Rs)</Label>
                <Input
                  type="text"
                  inputMode="decimal"
                  placeholder="0"
                  value={form.tip_amount}
                  onChange={(e) => setForm((f) => ({ ...f, tip_amount: e.target.value }))}
                />
              </div>
            </div>

            <div className="rounded-xl bg-gradient-to-r from-violet-50 to-purple-50 px-4 py-3">
              <div className="flex justify-between text-sm text-slate-600">
                <span>Services subtotal</span>
                <span>Rs {servicesSubtotal.toLocaleString()}</span>
              </div>
              {tip > 0 ? (
                <div className="mt-1 flex justify-between text-sm text-slate-600">
                  <span>Tip</span>
                  <span>Rs {tip.toLocaleString()}</span>
                </div>
              ) : null}
              <div className="mt-2 flex justify-between border-t border-violet-200/80 pt-2 text-lg font-bold text-violet-800">
                <span>Total received</span>
                <span>Rs {grandTotal.toLocaleString()}</span>
              </div>
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div className="space-y-2">
                <Label>Sale date</Label>
                <DatePicker
                  date={form.sale_date ? parseISO(form.sale_date) : undefined}
                  onDateChange={(d) =>
                    setForm((f) => ({
                      ...f,
                      sale_date: d ? format(d, "yyyy-MM-dd") : "",
                    }))
                  }
                  placeholder="Pick sale date"
                />
              </div>
              <div className="space-y-2">
                <Label>Payment method</Label>
                <Select
                  value={form.payment_method}
                  onValueChange={(v) =>
                    setForm((f) => ({ ...f, payment_method: v as typeof form.payment_method }))
                  }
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
            </div>

            {form.payment_method === "SPLIT" && (
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-2">
                  <Label>Cash</Label>
                  <Input
                    type="text"
                    inputMode="decimal"
                    value={form.cash_amount}
                    onChange={(e) => setForm((f) => ({ ...f, cash_amount: e.target.value }))}
                  />
                </div>
                <div className="space-y-2">
                  <Label>Card</Label>
                  <Input
                    type="text"
                    inputMode="decimal"
                    value={form.card_amount}
                    onChange={(e) => setForm((f) => ({ ...f, card_amount: e.target.value }))}
                  />
                </div>
              </div>
            )}

            <div className="space-y-2">
              <Label>Notes</Label>
              <Textarea
                placeholder="Optional note for this sale"
                value={form.notes}
                onChange={(e) => setForm((f) => ({ ...f, notes: e.target.value }))}
                rows={2}
              />
            </div>

            <LoadingButton
              className="h-12 w-full bg-violet-600 text-base hover:bg-violet-700"
              onClick={submit}
              loading={submitAction.loading}
              loadingText="Saving..."
              disabled={!form.lines.length}
            >
              Record sale
              {lineDetails.length > 0 ? ` (${lineDetails.length} service${lineDetails.length > 1 ? "s" : ""})` : ""}
            </LoadingButton>
          </CardContent>
        </Card>
      </div>

      <SalonBookingInvoiceDialog
        open={receiptOpen}
        onOpenChange={(open) => {
          setReceiptOpen(open);
          if (!open) {
            setReceiptAppointment(null);
            setReceiptPayment(null);
          }
        }}
        appointment={receiptAppointment}
        variant="sale"
        payment={receiptPayment ?? undefined}
      />
    </SalonPageLayout>
  );
}
