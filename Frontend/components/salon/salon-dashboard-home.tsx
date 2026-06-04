"use client";

import { useEffect, useState } from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { PageLoader } from "@/components/ui/page-loader";
import {
  Calendar,
  DollarSign,
  Clock,
  ChevronRight,
  LayoutDashboard,
  CalendarPlus,
  List,
} from "lucide-react";
import {
  salonApi,
  STATUS_COLORS,
  STATUS_LABELS,
  unwrap,
  type AppointmentStatus,
} from "@/lib/salon-api";
import { formatAppointmentServices } from "@/lib/appointment-display";
import { SalonPageLayout } from "./salon-page-layout";
import { SalonStatCard, SalonSectionCard, salonBtnPrimary } from "./salon-ui";
import { SalonAppointmentQuickActions } from "./salon-appointment-quick-actions";

interface SalonDashboardHomeProps {
  onNavigate?: (tab: string) => void;
}

export function SalonDashboardHome({ onNavigate }: SalonDashboardHomeProps) {
  const [loading, setLoading] = useState(true);
  const [data, setData] = useState<any>(null);

  const load = async () => {
    setLoading(true);
    try {
      const res = await salonApi.dashboard();
      setData(unwrap(res));
    } catch {
      setData(null);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  const appointments = data?.todayAppointments ?? [];
  const revenue = data?.todayRevenue ?? 0;
  const counts = data?.counts ?? {};
  const needsAction = (counts.scheduled ?? 0) + (counts.inProgress ?? 0);

  return (
    <SalonPageLayout
      title="Dashboard"
      description="Today's appointments, revenue, and team overview"
      icon={<LayoutDashboard className="h-6 w-6" />}
      actions={
        <Button className={salonBtnPrimary} onClick={() => onNavigate?.("salon-booking")}>
          <CalendarPlus className="mr-2 h-4 w-4" />
          New booking
        </Button>
      }
    >
      {loading && !data ? (
        <PageLoader message="Loading dashboard..." />
      ) : (
        <div className="space-y-6">
          <div className="flex flex-wrap gap-2 rounded-xl border border-slate-200/80 bg-white p-3 shadow-sm sm:p-4">
            <Button className={salonBtnPrimary} onClick={() => onNavigate?.("salon-booking")}>
              <CalendarPlus className="mr-2 h-4 w-4" />
              New booking
            </Button>
            <Button variant="outline" onClick={() => onNavigate?.("salon-appointments")}>
              <List className="mr-2 h-4 w-4" />
              All appointments
            </Button>
            <Button variant="outline" onClick={() => onNavigate?.("salon-calendar")}>
              Staff calendar
            </Button>
            <Button variant="outline" onClick={() => onNavigate?.("salon-new-sale")}>
              Record sale
            </Button>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <SalonStatCard
              label="Scheduled today"
              value={counts.scheduled ?? 0}
              icon={<Calendar className="h-5 w-5" />}
              tone="blue"
            />
            <SalonStatCard
              label="In progress"
              value={counts.inProgress ?? 0}
              icon={<Clock className="h-5 w-5" />}
              tone="amber"
            />
            <SalonStatCard
              label="Today's revenue"
              value={`Rs ${Number(revenue).toLocaleString()}`}
              icon={<DollarSign className="h-5 w-5" />}
              tone="emerald"
            />
            <SalonStatCard
              label="Pending checkouts"
              value={pending.length}
              icon={<ChevronRight className="h-5 w-5" />}
              tone="violet"
              onClick={() => onNavigate?.("salon-checkout")}
            />
          </div>

          <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
            <SalonSectionCard
              title="Today's appointments"
              description="Upcoming and in-progress visits"
            >
              <div className="max-h-96 space-y-2 overflow-y-auto p-4">
                {appointments.length === 0 ? (
                  <p className="py-8 text-center text-sm text-slate-500">No appointments today.</p>
                ) : (
                  appointments.map((a: any) => (
                    <div
                      key={a.id}
                      className="flex flex-col gap-2 rounded-lg border border-slate-100 bg-slate-50/50 p-3 sm:flex-row sm:items-center sm:justify-between"
                    >
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <p className="truncate font-medium text-slate-900">
                            {a.customer?.name ?? "Client"}
                          </p>
                          <Badge
                            className={STATUS_COLORS[a.status as AppointmentStatus]}
                          >
                            {STATUS_LABELS[a.status as AppointmentStatus]}
                          </Badge>
                        </div>
                        <p className="mt-0.5 truncate text-sm text-slate-500">
                          {a.start_time} · {formatAppointmentServices(a)} · {a.employee?.name}
                        </p>
                        <SalonAppointmentQuickActions
                          appointment={a}
                          onUpdated={load}
                          className="mt-2"
                        />
                      </div>
                    </div>
                  ))
                )}
              </div>
            </SalonSectionCard>

            <SalonSectionCard title="Staff today" description="Who is on the floor">
              <div className="max-h-96 space-y-2 overflow-y-auto p-4">
                {(data?.staffSummary ?? []).length === 0 ? (
                  <p className="py-8 text-center text-sm text-slate-500">No staff scheduled.</p>
                ) : (
                  (data?.staffSummary ?? []).map((s: any) => (
                    <div
                      key={s.id}
                      className="rounded-lg border border-slate-100 bg-slate-50/50 p-3"
                    >
                      <p className="font-medium text-slate-900">{s.name}</p>
                      <p className="text-sm text-slate-500">
                        {s.appointments?.length ?? 0} appointment(s)
                      </p>
                    </div>
                  ))
                )}
              </div>
            </SalonSectionCard>
          </div>
        </div>
      )}
    </SalonPageLayout>
  );
}
