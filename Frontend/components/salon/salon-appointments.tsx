"use client";

import { SalonPageLayout } from "./salon-page-layout";
import { SalonAppointmentsTable } from "./salon-appointments-table";
import { List } from "lucide-react";

export function SalonAppointments() {
  return (
    <SalonPageLayout
      title="All Appointments"
      description="View, filter, and manage scheduled appointments"
      icon={<List className="h-6 w-6" />}
    >
      <SalonAppointmentsTable />
    </SalonPageLayout>
  );
}
