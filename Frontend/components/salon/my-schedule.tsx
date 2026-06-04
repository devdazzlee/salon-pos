"use client";

import { useEffect, useMemo, useState } from "react";
import { Card, CardContent } from "@/components/ui/card";
import { LoadingButton } from "@/components/ui/loading-button";
import { PageLoader } from "@/components/ui/page-loader";
import { Badge } from "@/components/ui/badge";
import { useToast } from "@/hooks/use-toast";
import { format, parseISO } from "date-fns";
import { getApiErrorMessage } from "@/lib/api-error";
import {
  salonApi,
  STATUS_COLORS,
  STATUS_LABELS,
  unwrap,
  type AppointmentStatus,
} from "@/lib/salon-api";
import { formatAppointmentServices } from "@/lib/appointment-display";
import { SalonPageLayout } from "./salon-page-layout";
import { SalonEmptyState, SalonSectionCard, salonBtnPrimary } from "./salon-ui";
import { Clock, Play, CheckCircle2, UserX, Scissors } from "lucide-react";
import { cn } from "@/lib/utils";

const STATUS_BORDER: Partial<Record<AppointmentStatus, string>> = {
  SCHEDULED: "border-l-blue-500",
  IN_PROGRESS: "border-l-amber-500",
  COMPLETED: "border-l-emerald-500",
  CANCELLED: "border-l-slate-400",
  NO_SHOW: "border-l-red-400",
};

export function MySchedule() {
  const { toast } = useToast();
  const today = new Date().toISOString().slice(0, 10);
  const todayLabel = format(parseISO(today), "EEEE, MMMM d");
  const [appointments, setAppointments] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [actionId, setActionId] = useState<string | null>(null);

  const load = async () => {
    setLoading(true);
    try {
      const res = await salonApi.appointments({ date: today });
      const list = unwrap(res) ?? [];
      list.sort((a: any, b: any) =>
        String(a.start_time).localeCompare(String(b.start_time))
      );
      setAppointments(list);
    } catch (e) {
      setAppointments([]);
      toast({
        title: getApiErrorMessage(e, "Failed to load schedule"),
        variant: "destructive",
      });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  const counts = useMemo(() => {
    const c = { scheduled: 0, inProgress: 0, completed: 0, other: 0 };
    for (const a of appointments) {
      if (a.status === "SCHEDULED") c.scheduled++;
      else if (a.status === "IN_PROGRESS") c.inProgress++;
      else if (a.status === "COMPLETED") c.completed++;
      else c.other++;
    }
    return c;
  }, [appointments]);

  const updateStatus = async (id: string, status: AppointmentStatus) => {
    if (actionId) return;
    setActionId(id);
    try {
      await salonApi.updateStatus(id, status);
      toast({ title: `Marked as ${STATUS_LABELS[status]}` });
      await load();
    } catch (e) {
      toast({
        title: getApiErrorMessage(e, "Failed to update appointment"),
        variant: "destructive",
      });
    } finally {
      setActionId(null);
    }
  };

  return (
    <SalonPageLayout
      title="My Schedule"
      description={todayLabel}
      icon={<Clock className="h-6 w-6" />}
    >
      {loading && appointments.length === 0 ? (
        <PageLoader message="Loading your schedule..." />
      ) : (
        <div className="space-y-5">
          <div className="flex flex-wrap gap-2">
            <span className="inline-flex items-center rounded-full border border-blue-200 bg-blue-50 px-3 py-1 text-sm font-medium text-blue-800">
              {counts.scheduled} scheduled
            </span>
            <span className="inline-flex items-center rounded-full border border-amber-200 bg-amber-50 px-3 py-1 text-sm font-medium text-amber-800">
              {counts.inProgress} in progress
            </span>
            <span className="inline-flex items-center rounded-full border border-emerald-200 bg-emerald-50 px-3 py-1 text-sm font-medium text-emerald-800">
              {counts.completed} completed
            </span>
            {counts.other > 0 ? (
              <span className="inline-flex items-center rounded-full border border-slate-200 bg-slate-50 px-3 py-1 text-sm font-medium text-slate-600">
                {counts.other} other
              </span>
            ) : null}
          </div>

          <SalonSectionCard
            title="Today's appointments"
            description={`${appointments.length} visit${appointments.length === 1 ? "" : "s"} on your calendar`}
          >
            {appointments.length === 0 ? (
              <SalonEmptyState
                title="Nothing on your schedule today"
                description="You have no appointments assigned for today."
              />
            ) : (
              <div className="grid grid-cols-1 gap-4 p-4 sm:p-5 lg:grid-cols-2">
                {appointments.map((a) => {
                  const status = a.status as AppointmentStatus;
                  const isBusy = actionId === a.id;

                  return (
                    <Card
                      key={a.id}
                      className={cn(
                        "overflow-hidden border-slate-200/90 shadow-sm transition-shadow hover:shadow-md",
                        "border-l-4",
                        STATUS_BORDER[status] ?? "border-l-violet-500"
                      )}
                    >
                      <CardContent className="p-0">
                        <div className="flex flex-col sm:flex-row sm:items-stretch">
                          <div className="flex shrink-0 flex-row items-center gap-3 border-b border-slate-100 bg-slate-50/80 px-4 py-3 sm:w-36 sm:flex-col sm:items-start sm:justify-center sm:border-b-0 sm:border-r">
                            <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                              Time
                            </p>
                            <p className="text-lg font-bold leading-tight text-slate-900">
                              {a.start_time}
                            </p>
                            <p className="text-sm text-slate-500">to {a.end_time}</p>
                          </div>

                          <div className="min-w-0 flex-1 space-y-3 p-4">
                            <div className="flex flex-wrap items-start justify-between gap-2">
                              <div className="min-w-0">
                                <p className="truncate text-base font-semibold text-slate-900">
                                  {a.customer?.name ?? "Walk-in client"}
                                </p>
                                <p className="mt-0.5 flex items-center gap-1.5 text-sm text-slate-600">
                                  <Scissors className="h-3.5 w-3.5 shrink-0 text-violet-500" />
                                  <span className="truncate">
                                    {formatAppointmentServices(a)}
                                    {a.service?.duration_minutes
                                      ? ` · ${a.service.duration_minutes} min`
                                      : ""}
                                  </span>
                                </p>
                              </div>
                              <Badge className={cn("shrink-0", STATUS_COLORS[status])}>
                                {STATUS_LABELS[status]}
                              </Badge>
                            </div>

                            {a.notes ? (
                              <p className="rounded-md bg-slate-50 px-2.5 py-1.5 text-xs text-slate-600 line-clamp-2">
                                {a.notes}
                              </p>
                            ) : null}

                            {(status === "SCHEDULED" || status === "IN_PROGRESS") && (
                              <div className="flex flex-wrap gap-2 border-t border-slate-100 pt-3">
                                {status === "SCHEDULED" && (
                                  <>
                                    <LoadingButton
                                      size="sm"
                                      className={salonBtnPrimary}
                                      loading={isBusy}
                                      loadingText="Starting..."
                                      disabled={!!actionId && !isBusy}
                                      onClick={() => updateStatus(a.id, "IN_PROGRESS")}
                                    >
                                      <Play className="mr-1.5 h-3.5 w-3.5" />
                                      Start service
                                    </LoadingButton>
                                    <LoadingButton
                                      size="sm"
                                      variant="outline"
                                      loading={isBusy}
                                      loadingText="..."
                                      disabled={!!actionId && !isBusy}
                                      onClick={() => updateStatus(a.id, "NO_SHOW")}
                                    >
                                      <UserX className="mr-1.5 h-3.5 w-3.5" />
                                      No show
                                    </LoadingButton>
                                  </>
                                )}
                                {status === "IN_PROGRESS" && (
                                  <LoadingButton
                                    size="sm"
                                    className={salonBtnPrimary}
                                    loading={isBusy}
                                    loadingText="Saving..."
                                    disabled={!!actionId && !isBusy}
                                    onClick={() => updateStatus(a.id, "COMPLETED")}
                                  >
                                    <CheckCircle2 className="mr-1.5 h-3.5 w-3.5" />
                                    Mark complete
                                  </LoadingButton>
                                )}
                              </div>
                            )}

                            {status === "COMPLETED" && (
                              <p className="text-xs font-medium text-emerald-700">
                                Completed. No further action needed.
                              </p>
                            )}
                          </div>
                        </div>
                      </CardContent>
                    </Card>
                  );
                })}
              </div>
            )}
          </SalonSectionCard>
        </div>
      )}
    </SalonPageLayout>
  );
}
