import apiClient from "./apiClient";

export type AppointmentStatus =
  | "SCHEDULED"
  | "IN_PROGRESS"
  | "COMPLETED"
  | "CANCELLED"
  | "NO_SHOW";

export type BookingSource = "WALK_IN" | "CALL" | "STAFF_REQUEST";

export function unwrap<T>(res: { data?: { data?: T; success?: boolean } }): T {
  const body = res.data as { data?: T } | T;
  if (body && typeof body === "object" && "data" in body && body.data !== undefined) {
    return body.data as T;
  }
  return body as T;
}

/** Unwrap API responses that should be a client (or other) list array. */
export function unwrapList<T>(res: { data?: unknown }): T[] {
  const raw = unwrap<T[] | { data?: T[] }>(res);
  if (Array.isArray(raw)) return raw;
  if (raw && typeof raw === "object" && Array.isArray((raw as { data?: T[] }).data)) {
    return (raw as { data: T[] }).data;
  }
  return [];
}

export const salonApi = {
  dashboard: (date?: string) =>
    apiClient.get("/salon/dashboard", { params: { date } }),

  services: (all = false) =>
    apiClient.get("/salon/services", { params: all ? { all: "true" } : {} }),

  createService: (data: {
    name: string;
    price: number;
    duration_minutes?: number;
    commission_rate?: number;
  }) => apiClient.post("/salon/services", data),

  updateService: (id: string, data: Record<string, unknown>) =>
    apiClient.put(`/salon/services/${id}`, data),

  deleteService: (id: string) => apiClient.delete(`/salon/services/${id}`),

  staff: () => apiClient.get("/salon/staff"),

  listClients: (params?: { search?: string; page?: number; limit?: number }) =>
    apiClient.get("/salon/clients", { params }),

  searchClients: (q: string) =>
    apiClient.get("/salon/clients/search", { params: { q } }),

  getClient: (id: string) => apiClient.get(`/salon/clients/${id}`),

  createClient: (data: {
    name: string;
    phone_number?: string;
    email?: string;
    salon_notes?: string;
  }) => apiClient.post("/salon/clients", data),

  updateClient: (id: string, data: Record<string, unknown>) =>
    apiClient.put(`/salon/clients/${id}`, data),

  deleteClient: (id: string) => apiClient.delete(`/salon/clients/${id}`),

  availableSlots: (employee_id: string, date: string, service_ids: string[]) => {
    const ids = service_ids.filter(Boolean);
    return apiClient.get("/salon/slots", {
      params: {
        employee_id,
        date,
        service_id: ids[0],
        service_ids: ids.join(","),
      },
    });
  },

  earliestSlot: (date: string, service_ids: string[]) => {
    const ids = service_ids.filter(Boolean);
    return apiClient.get("/salon/slots/earliest", {
      params: {
        date,
        service_id: ids[0],
        service_ids: ids.join(","),
      },
    });
  },

  appointments: (params?: Record<string, string>) =>
    apiClient.get("/salon/appointments", { params }),

  createAppointment: (data: {
    customer_id: string;
    service_id?: string;
    service_ids?: string[];
    appointment_date: string;
    booking_source?: BookingSource;
    notes?: string;
    auto_assign?: boolean;
    employee_id?: string;
    start_time?: string;
  }) =>
    apiClient.post("/salon/appointments", {
      ...data,
      service_id: data.service_id ?? data.service_ids?.[0],
    }),

  updateAppointment: (id: string, data: Record<string, unknown>) =>
    apiClient.put(`/salon/appointments/${id}`, data),

  updateStatus: (id: string, status: AppointmentStatus) =>
    apiClient.patch(`/salon/appointments/${id}/status`, { status }),

  cancel: (id: string) => apiClient.post(`/salon/appointments/${id}/cancel`),

  checkout: (id: string, data: Record<string, unknown>) =>
    apiClient.post(`/salon/appointments/${id}/checkout`, data),

  calendar: (date: string, employee_id?: string) =>
    apiClient.get("/salon/calendar", { params: { date, employee_id } }),

  blockSlot: (data: Record<string, unknown>) =>
    apiClient.post("/salon/blocks", data),

  createSale: (data: {
    customer_id: string;
    service_id?: string;
    items?: { service_id: string; amount: number }[];
    employee_id?: string;
    amount?: number;
    tip_amount?: number;
    payment_method: string;
    cash_amount?: number;
    card_amount?: number;
    notes?: string;
    sale_date?: string;
  }) => apiClient.post("/salon/sales", data),

  listSales: (params?: Record<string, string>) =>
    apiClient.get("/salon/sales", { params }),
};

export const BOOKING_SOURCES: { value: BookingSource; label: string }[] = [
  { value: "WALK_IN", label: "Walk-In" },
  { value: "CALL", label: "Over the Call" },
  { value: "STAFF_REQUEST", label: "Staff Request" },
];

export const STATUS_LABELS: Record<AppointmentStatus, string> = {
  SCHEDULED: "Scheduled",
  IN_PROGRESS: "In Progress",
  COMPLETED: "Completed",
  CANCELLED: "Cancelled",
  NO_SHOW: "No Show",
};

export const STATUS_COLORS: Record<AppointmentStatus, string> = {
  SCHEDULED: "bg-blue-100 text-blue-800",
  IN_PROGRESS: "bg-amber-100 text-amber-800",
  COMPLETED: "bg-emerald-100 text-emerald-800",
  CANCELLED: "bg-gray-100 text-gray-600",
  NO_SHOW: "bg-red-100 text-red-800",
};
