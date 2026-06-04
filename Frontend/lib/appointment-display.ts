/** Display helpers for salon appointments with one or more services. */

export type AppointmentLine = {
  service_id?: string;
  service?: { id?: string; name?: string; price?: unknown };
  price?: unknown;
  duration_minutes?: number;
};

export type AppointmentWithServices = {
  service?: { name?: string; price?: unknown };
  appointment_services?: AppointmentLine[];
  duration_minutes?: number;
};

export function getAppointmentServiceIds(appt: {
  service_id?: string;
  appointment_services?: Array<{ service_id?: string; service?: { id?: string } }>;
}): string[] {
  const lines = appt.appointment_services;
  if (lines?.length) {
    return lines.map((l) => l.service_id ?? l.service?.id ?? "").filter(Boolean);
  }
  return appt.service_id ? [appt.service_id] : [];
}

export function formatAppointmentServices(appt: AppointmentWithServices): string {
  const lines = appt.appointment_services;
  if (lines?.length) {
    const names = lines
      .map((l) => l.service?.name)
      .filter((n): n is string => Boolean(n));
    if (names.length) return names.join(", ");
  }
  return appt.service?.name ?? "-";
}

export function appointmentServicesSubtotal(appt: AppointmentWithServices): number {
  const lines = appt.appointment_services;
  if (lines?.length) {
    return lines.reduce((sum, l) => sum + Number(l.price ?? l.service?.price ?? 0), 0);
  }
  return Number(appt.service?.price ?? 0);
}

export function sumServiceDurations(
  services: Array<{ duration_minutes?: number }>
): number {
  return services.reduce((sum, s) => sum + (s.duration_minutes ?? 0), 0);
}

export function sumServicePrices(services: Array<{ price?: unknown }>): number {
  return services.reduce((sum, s) => sum + Number(s.price ?? 0), 0);
}
