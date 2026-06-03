"use client";

import { SalonPageLayout } from "./salon-page-layout";
import { SalonAppointmentForm } from "./salon-appointment-form";
import { CalendarPlus } from "lucide-react";

export function SalonBooking() {
  return (
    <SalonPageLayout
      title="New Booking"
      description="Schedule a new appointment for a client"
      icon={<CalendarPlus className="h-6 w-6" />}
    >
      <SalonAppointmentForm />
    </SalonPageLayout>
  );
}
