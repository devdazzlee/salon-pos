"use client";

import { useEffect, useMemo, useState } from "react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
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
import { Banknote, UserPlus } from "lucide-react";

type SaleFormInput = {
  customer_id: string;
  client_name: string;
  client_phone: string;
  service_id: string;
  employee_id: string;
  amount: string;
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
    service_id: "",
    employee_id: "",
    amount: "",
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

export function SalonNewSale() {
  const { toast } = useToast();
  const submitAction = useAsyncAction();
  const createClientAction = useAsyncAction();
  const [services, setServices] = useState<any[]>([]);
  const [staff, setStaff] = useState<any[]>([]);
  const [bootLoading, setBootLoading] = useState(true);
  const [clientsRefreshToken, setClientsRefreshToken] = useState(0);
  const [form, setForm] = useState<SaleFormInput>(defaultSaleForm);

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

  const amountNum = parseMoney(form.amount);
  const tipNum = parseMoney(form.tip_amount);
  const total = useMemo(() => {
    const a = Number.isFinite(amountNum) ? amountNum : 0;
    const t = Number.isFinite(tipNum) ? tipNum : 0;
    return a + t;
  }, [amountNum, tipNum]);

  useEffect(() => {
    const totalStr = total > 0 ? String(total) : "";
    if (form.payment_method === "CASH") {
      setForm((f) => ({ ...f, cash_amount: totalStr, card_amount: "" }));
    } else if (form.payment_method === "CARD") {
      setForm((f) => ({ ...f, card_amount: totalStr, cash_amount: "" }));
    }
  }, [total, form.payment_method]);

  const onServiceChange = (serviceId: string) => {
    const svc = services.find((s) => s.id === serviceId);
    setForm((f) => ({
      ...f,
      service_id: serviceId,
      amount: svc ? String(svc.price) : "",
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
    if (!form.service_id) {
      toast({ title: "Select a service", variant: "destructive" });
      return;
    }
    if (!Number.isFinite(amountNum) || amountNum <= 0) {
      toast({ title: "Enter a valid amount received", variant: "destructive" });
      return;
    }

    const tip = Number.isFinite(tipNum) && tipNum >= 0 ? tipNum : 0;
    const cash = parseMoney(form.cash_amount);
    const card = parseMoney(form.card_amount);

    await submitAction.run(async () => {
      try {
        await salonApi.createSale({
          customer_id: form.customer_id,
          service_id: form.service_id,
          employee_id: form.employee_id || undefined,
          amount: amountNum,
          tip_amount: tip,
          payment_method: form.payment_method,
          cash_amount: Number.isFinite(cash) ? cash : 0,
          card_amount: Number.isFinite(card) ? card : 0,
          notes: form.notes.trim() || undefined,
          sale_date: form.sale_date,
        });
        toast({ title: "Sale recorded successfully" });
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
      description="Record how much you received from a client and for which service"
      icon={<Banknote className="h-6 w-6" />}
    >
      <div className="grid grid-cols-1 gap-6 xl:grid-cols-2 max-w-5xl">
        <Card className="shadow-sm">
          <CardHeader className="border-b bg-gray-50/50">
            <CardTitle className="text-lg">Client</CardTitle>
            <CardDescription>Who paid?</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4 pt-6">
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
            <div className="grid grid-cols-2 gap-3">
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
              onClick={createNewClient}
              loading={createClientAction.loading}
              loadingText="Creating..."
            >
              <UserPlus className="mr-2 h-4 w-4" />
              Create client
            </LoadingButton>
          </CardContent>
        </Card>

        <Card className="shadow-sm">
          <CardHeader className="border-b bg-gray-50/50">
            <CardTitle className="text-lg">Sale details</CardTitle>
            <CardDescription>Service & payment</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4 pt-6">
            <div className="space-y-2">
              <Label>Service *</Label>
              <Select value={form.service_id} onValueChange={onServiceChange}>
                <SelectTrigger>
                  <SelectValue placeholder="Select service" />
                </SelectTrigger>
                <SelectContent>
                  {services.map((s) => (
                    <SelectItem key={s.id} value={s.id}>
                      {s.name} — Rs {Number(s.price).toLocaleString()}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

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
                  <SelectItem value="none">— Not specified —</SelectItem>
                  {staff.map((s) => (
                    <SelectItem key={s.id} value={s.id}>
                      {s.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-2">
                <Label>Amount received (Rs) *</Label>
                <Input
                  type="text"
                  inputMode="decimal"
                  placeholder="0"
                  value={form.amount}
                  onChange={(e) => setForm((f) => ({ ...f, amount: e.target.value }))}
                />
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
                value={form.notes}
                onChange={(e) => setForm((f) => ({ ...f, notes: e.target.value }))}
                rows={2}
              />
            </div>

            <p className="text-xl font-bold text-violet-700">
              Total: Rs {total.toLocaleString()}
            </p>

            <LoadingButton
              className="w-full h-11 bg-violet-600 hover:bg-violet-700"
              onClick={submit}
              loading={submitAction.loading}
              loadingText="Saving sale..."
            >
              Record Sale
            </LoadingButton>
          </CardContent>
        </Card>
      </div>
    </SalonPageLayout>
  );
}
