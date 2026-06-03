"use client";

import { useEffect, useState } from "react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { LoadingButton } from "@/components/ui/loading-button";
import { LoadingSpinner } from "@/components/ui/loading-spinner";
import { useAsyncAction } from "@/hooks/use-async-action";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useToast } from "@/hooks/use-toast";
import { DatePicker } from "@/components/ui/date-picker";
import { format, parseISO } from "date-fns";
import { invalidateSalonClientsCache } from "@/hooks/use-salon-clients";
import { getApiErrorMessage } from "@/lib/api-error";
import { salonApi, BOOKING_SOURCES, unwrap, type BookingSource } from "@/lib/salon-api";
import { ClientSearchCombobox } from "./client-search-combobox";
import { UserPlus, Search, Clock, CheckCircle2 } from "lucide-react";
import { cn } from "@/lib/utils";

interface SalonAppointmentFormProps {
  onSuccess?: () => void;
  initial?: {
    id?: string;
    customer_id?: string;
    client_name?: string;
    client_phone?: string;
    service_id?: string;
    employee_id?: string;
    appointment_date?: string;
    start_time?: string;
    booking_source?: BookingSource;
    notes?: string;
  };
}

function defaultAppointmentForm(initial?: SalonAppointmentFormProps["initial"]) {
  return {
    customer_id: initial?.customer_id ?? "",
    client_name: initial?.client_name ?? "",
    client_phone: initial?.client_phone ?? "",
    service_id: initial?.service_id ?? "",
    employee_id: initial?.employee_id ?? "",
    any_staff: false,
    appointment_date:
      initial?.appointment_date ?? new Date().toISOString().slice(0, 10),
    start_time: initial?.start_time ?? "",
    booking_source: (initial?.booking_source ?? "WALK_IN") as BookingSource,
    notes: initial?.notes ?? "",
  };
}

export function SalonAppointmentForm({ onSuccess, initial }: SalonAppointmentFormProps) {
  const { toast } = useToast();
  const isEdit = Boolean(initial?.id);
  const [services, setServices] = useState<any[]>([]);
  const [staff, setStaff] = useState<any[]>([]);
  const [clientsRefreshToken, setClientsRefreshToken] = useState(0);
  const [slots, setSlots] = useState<{ start_time: string; end_time: string }[]>([]);
  const [loadingSlots, setLoadingSlots] = useState(false);
  const [bootLoading, setBootLoading] = useState(true);
  const submitAction = useAsyncAction();
  const createClientAction = useAsyncAction();
  const earliestAction = useAsyncAction();

  const [form, setForm] = useState(() => defaultAppointmentForm(initial));

  useEffect(() => {
    setBootLoading(true);
    Promise.all([salonApi.services(), salonApi.staff()])
      .then(([sRes, stRes]) => {
        setServices(unwrap(sRes) ?? []);
        setStaff(unwrap(stRes) ?? []);
      })
      .finally(() => setBootLoading(false));
  }, []);

  useEffect(() => {
    if (!form.service_id || !form.appointment_date || form.any_staff) {
      setSlots([]);
      return;
    }
    if (!form.employee_id) return;

    setLoadingSlots(true);
    salonApi
      .availableSlots(form.employee_id, form.appointment_date, form.service_id)
      .then((res) => setSlots(unwrap(res) ?? []))
      .catch(() => setSlots([]))
      .finally(() => setLoadingSlots(false));
  }, [form.employee_id, form.appointment_date, form.service_id, form.any_staff]);

  const selectedClientLabel =
    form.customer_id && form.client_name
      ? `${form.client_name}${form.client_phone ? ` · ${form.client_phone}` : ""}`
      : null;

  const createNewClient = async () => {
    if (!form.client_name.trim()) {
      toast({ title: "Enter client name", variant: "destructive" });
      return;
    }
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
  };

  const findEarliest = async () => {
    if (!form.service_id || !form.appointment_date) return;
    const res = await salonApi.earliestSlot(form.appointment_date, form.service_id);
    const slot = unwrap(res);
    if (!slot) {
      toast({ title: "No slots available", variant: "destructive" });
      return;
    }
    setForm((f) => ({
      ...f,
      employee_id: slot.employee_id,
      start_time: slot.start_time,
      any_staff: false,
    }));
    toast({ title: `Slot: ${slot.employee_name} at ${slot.start_time}` });
  };

  const submit = async () => {
    if (submitAction.loading) return;

    if (!form.customer_id) {
      toast({ title: "Select or create a client", variant: "destructive" });
      return;
    }
    if (!form.service_id || !form.start_time) {
      toast({ title: "Select service and time slot", variant: "destructive" });
      return;
    }

    let employeeId = form.employee_id;
    let startTime = form.start_time;

    if (form.any_staff && !employeeId) {
      try {
        const res = await salonApi.earliestSlot(form.appointment_date, form.service_id);
        const slot = unwrap(res);
        if (!slot) {
          toast({ title: "No available slots", variant: "destructive" });
          return;
        }
        employeeId = slot.employee_id;
        startTime = slot.start_time;
      } catch (e) {
        toast({
          title: getApiErrorMessage(e, "Could not find an available slot"),
          variant: "destructive",
        });
        return;
      }
    }

    if (!employeeId) {
      toast({ title: "Select staff or use Find earliest", variant: "destructive" });
      return;
    }

    const payload = {
      customer_id: form.customer_id,
      service_id: form.service_id,
      employee_id: employeeId,
      appointment_date: form.appointment_date,
      start_time: startTime,
      booking_source: form.booking_source,
      notes: form.notes.trim() || undefined,
    };

    await submitAction.run(async () => {
      try {
        if (isEdit && initial?.id) {
          await salonApi.updateAppointment(initial.id, payload);
          toast({ title: "Appointment updated" });
        } else {
          await salonApi.createAppointment(payload);
          toast({ title: "Appointment booked" });
          setForm(defaultAppointmentForm());
          setSlots([]);
        }
        onSuccess?.();
      } catch (e) {
        toast({
          title: getApiErrorMessage(e, "Failed to save appointment"),
          variant: "destructive",
        });
      }
    });
  };

  if (bootLoading) {
    return (
      <div className="flex items-center justify-center py-16 text-gray-500 gap-2">
        <LoadingSpinner size="md" />
        Loading form...
      </div>
    );
  }

  return (
    <div className="grid grid-cols-1 gap-6 xl:grid-cols-2">
      <Card className="shadow-sm">
        <CardHeader className="border-b bg-gray-50/50">
          <CardTitle className="flex items-center gap-2 text-lg">
            <Search className="h-5 w-5 text-violet-600" />
            Client
          </CardTitle>
          <CardDescription>Search existing or add a new client</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4 pt-6">
          {selectedClientLabel && (
            <div className="flex items-center gap-2 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-sm text-emerald-800">
              <CheckCircle2 className="h-4 w-4 shrink-0" />
              {selectedClientLabel}
            </div>
          )}
          <ClientSearchCombobox
            label="Search by name or phone"
            placeholder="Select or search client..."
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
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label htmlFor="new-name">New client name</Label>
              <Input
                id="new-name"
                value={form.client_name}
                onChange={(e) =>
                  setForm((f) => ({
                    ...f,
                    client_name: e.target.value,
                    customer_id: "",
                  }))
                }
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="new-phone">Phone</Label>
              <Input
                id="new-phone"
                value={form.client_phone}
                onChange={(e) => setForm((f) => ({ ...f, client_phone: e.target.value }))}
              />
            </div>
          </div>
          <LoadingButton
            type="button"
            variant="outline"
            onClick={createNewClient}
            loading={createClientAction.loading}
            loadingText="Creating..."
            className="w-full sm:w-auto"
          >
            <UserPlus className="mr-2 h-4 w-4" />
            Create new client
          </LoadingButton>
        </CardContent>
      </Card>

      <Card className="shadow-sm">
        <CardHeader className="border-b bg-gray-50/50">
          <CardTitle className="flex items-center gap-2 text-lg">
            <Clock className="h-5 w-5 text-violet-600" />
            Appointment details
          </CardTitle>
          <CardDescription>Service, staff, date & time</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4 pt-6">
          <div className="space-y-2">
            <Label>Service *</Label>
            <Select
              value={form.service_id}
              onValueChange={(v) => setForm((f) => ({ ...f, service_id: v, start_time: "" }))}
            >
              <SelectTrigger>
                <SelectValue placeholder="Select service" />
              </SelectTrigger>
              <SelectContent>
                {services.map((s) => (
                  <SelectItem key={s.id} value={s.id}>
                    {s.name} — Rs {Number(s.price).toLocaleString()} ({s.duration_minutes} min)
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="space-y-2">
            <Label>Staff *</Label>
            <div className="flex flex-wrap gap-2">
              <Button
                type="button"
                size="sm"
                variant={form.any_staff ? "default" : "outline"}
                className={form.any_staff ? "bg-violet-600 hover:bg-violet-700" : ""}
                onClick={() => setForm((f) => ({ ...f, any_staff: true, employee_id: "" }))}
              >
                Any available
              </Button>
              <Button type="button" size="sm" variant="outline" onClick={findEarliest}>
                Find earliest
              </Button>
            </div>
            {!form.any_staff && (
              <Select
                value={form.employee_id}
                onValueChange={(v) => setForm((f) => ({ ...f, employee_id: v, start_time: "" }))}
              >
                <SelectTrigger>
                  <SelectValue placeholder="Select stylist" />
                </SelectTrigger>
                <SelectContent>
                  {staff.map((s) => (
                    <SelectItem key={s.id} value={s.id}>
                      {s.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label>Date *</Label>
              <DatePicker
                date={
                  form.appointment_date ? parseISO(form.appointment_date) : undefined
                }
                onDateChange={(d) =>
                  setForm((f) => ({
                    ...f,
                    appointment_date: d ? format(d, "yyyy-MM-dd") : "",
                    start_time: "",
                  }))
                }
                placeholder="Pick appointment date"
              />
            </div>
            <div className="space-y-2">
              <Label>Booking source</Label>
              <Select
                value={form.booking_source}
                onValueChange={(v) =>
                  setForm((f) => ({ ...f, booking_source: v as BookingSource }))
                }
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {BOOKING_SOURCES.map((b) => (
                    <SelectItem key={b.value} value={b.value}>
                      {b.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>

          {!form.any_staff && form.service_id && form.employee_id && (
            <div className="space-y-2">
              <Label className="flex items-center gap-2">
                Time slot *
                {loadingSlots && <LoadingSpinner size="sm" />}
              </Label>
              {loadingSlots ? (
                <p className="text-sm text-gray-500">Loading available slots...</p>
              ) : slots.length === 0 ? (
                <p className="text-sm text-amber-600">No slots available for this date.</p>
              ) : (
                <div className="flex flex-wrap gap-2">
                  {slots.map((slot) => (
                    <Button
                      key={slot.start_time}
                      type="button"
                      size="sm"
                      variant={form.start_time === slot.start_time ? "default" : "outline"}
                      className={cn(
                        form.start_time === slot.start_time &&
                          "bg-violet-600 hover:bg-violet-700"
                      )}
                      onClick={() => setForm((f) => ({ ...f, start_time: slot.start_time }))}
                    >
                      {slot.start_time}
                    </Button>
                  ))}
                </div>
              )}
            </div>
          )}

          {form.any_staff && form.start_time && (
            <Badge variant="secondary">Selected: {form.start_time}</Badge>
          )}

          <div className="space-y-2">
            <Label>Notes</Label>
            <Textarea
              placeholder="Allergies, preferences..."
              value={form.notes}
              onChange={(e) => setForm((f) => ({ ...f, notes: e.target.value }))}
              rows={3}
            />
          </div>
        </CardContent>
      </Card>

      <div className="xl:col-span-2 sticky bottom-0 z-10 -mx-2 border-t bg-white/95 px-2 py-4 backdrop-blur sm:static sm:border-0 sm:bg-transparent sm:p-0">
        <LoadingButton
          className="w-full h-12 text-base bg-violet-600 hover:bg-violet-700 shadow-md sm:max-w-md"
          onClick={submit}
          loading={submitAction.loading}
          loadingText={isEdit ? "Updating..." : "Booking..."}
        >
          {isEdit ? "Update Appointment" : "Book Appointment"}
        </LoadingButton>
      </div>
    </div>
  );
}
