"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { DatePicker } from "@/components/ui/date-picker";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { format, parseISO } from "date-fns";
import { salonApi, unwrap, type AppointmentStatus } from "@/lib/salon-api";
import { formatAppointmentServices } from "@/lib/appointment-display";
import { SalonAppointmentQuickActions } from "./salon-appointment-quick-actions";
import { SalonAppointmentStatusPill } from "./salon-appointment-status-pill";
import { SalonEmptyState } from "./salon-ui";
import { normalizeUserRole } from "@/lib/role-utils";
import { getApiErrorMessage } from "@/lib/api-error";
import { useToast } from "@/hooks/use-toast";
import { SalonPageLayout } from "./salon-page-layout";
import { cn } from "@/lib/utils";
import { Calendar, CalendarRange, Clock, History, User, Users, X } from "lucide-react";
import {
  SalonCalendarStaffGridSkeleton,
  SalonCalendarToolbarSkeleton,
} from "./salon-skeletons";

type RangeMode = "day" | "upcoming" | "past";

function rangeModeHint(mode: RangeMode) {
  if (mode === "upcoming") {
    return "Every booking from today onward (same as All Appointments when no date filter).";
  }
  if (mode === "past") {
    return "All bookings before today, newest first.";
  }
  return "Bookings on the selected date only.";
}

function rangeModeSummary(mode: RangeMode, formattedDay: string, oneStylist: boolean) {
  if (mode === "upcoming") return "(from today · all stylists)";
  if (mode === "past") return "(before today · all stylists)";
  return oneStylist ? `(${formattedDay} · one stylist)` : `(${formattedDay} · all stylists)`;
}

function todayKey() {
  return new Date().toISOString().slice(0, 10);
}

function appointmentDayKey(raw: string | Date): string {
  if (typeof raw === "string") return raw.slice(0, 10);
  try {
    return format(new Date(raw), "yyyy-MM-dd");
  } catch {
    return "";
  }
}

export function SalonCalendar() {
  const { toast } = useToast();
  const [date, setDate] = useState(todayKey);
  const [rangeMode, setRangeMode] = useState<RangeMode>("day");
  const [viewMode, setViewMode] = useState<"all" | "individual">("all");
  const [employeeId, setEmployeeId] = useState<string>("");
  const [data, setData] = useState<any>(null);
  const [staff, setStaff] = useState<any[]>([]);
  const [initialLoading, setInitialLoading] = useState(true);
  const [fetching, setFetching] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);

  const role = normalizeUserRole(
    typeof window !== "undefined" ? localStorage.getItem("role") : null
  );
  const isStaffOnly = role === "STAFF";

  const hasLoadedOnce = useRef(false);

  const load = useCallback(async () => {
    setLoadError(null);
    const showFullPage = !hasLoadedOnce.current;
    if (showFullPage) setInitialLoading(true);
    else setFetching(true);

    try {
      const emp = viewMode === "individual" && employeeId ? employeeId : undefined;
      const staffRes = await salonApi.staff();
      const staffList = unwrap(staffRes) ?? [];

      if (rangeMode === "upcoming" || rangeMode === "past") {
        const params: Record<string, string> =
          rangeMode === "upcoming"
            ? { from: todayKey() }
            : { before: todayKey() };
        if (emp) params.employee_id = emp;
        const apptRes = await salonApi.appointments(params);
        const allAppts = unwrap(apptRes) ?? [];
        setStaff(staffList);
        setData({
          staff: staffList,
          appointments: allAppts,
          blocks: [],
          rangeMode,
        });
      } else {
        const calRes = await salonApi.calendar(date, emp);
        const payload = unwrap(calRes) as any;
        const resolvedStaff =
          staffList.length > 0 ? staffList : (payload?.staff ?? []);
        setStaff(resolvedStaff);
        setData({ ...payload, rangeMode: "day" });
      }
      hasLoadedOnce.current = true;
    } catch (e) {
      const msg = getApiErrorMessage(e, "Failed to load calendar");
      setLoadError(msg);
      if (showFullPage) setData(null);
      toast({ title: msg, variant: "destructive" });
    } finally {
      setInitialLoading(false);
      setFetching(false);
    }
  }, [date, rangeMode, viewMode, employeeId, toast]);

  const clearFilters = () => {
    setDate(todayKey());
    setRangeMode("day");
    setViewMode("all");
    setEmployeeId("");
  };

  const hasActiveFilters =
    rangeMode !== "day" ||
    viewMode !== "all" ||
    Boolean(employeeId) ||
    date !== todayKey();

  useEffect(() => {
    void load();
  }, [load]);

  const appointments = data?.appointments ?? [];
  const blocks = data?.blocks ?? [];
  const displayStaff =
    viewMode === "individual" && employeeId
      ? staff.filter((s) => s.id === employeeId)
      : staff;
  const formattedDay = (() => {
    try {
      return format(parseISO(date), "EEEE, d MMMM yyyy");
    } catch {
      return date;
    }
  })();

  if (initialLoading && !data) {
    return (
      <SalonPageLayout
        title="Staff Calendar"
        description="View booked, available, and blocked slots by stylist"
        icon={<Calendar className="h-6 w-6" />}
      >
        <div className="space-y-6">
          <SalonCalendarToolbarSkeleton />
          <SalonCalendarStaffGridSkeleton count={viewMode === "individual" ? 1 : 3} />
        </div>
      </SalonPageLayout>
    );
  }

  return (
    <SalonPageLayout
      title="Staff Calendar"
      description="View booked, available, and blocked slots by stylist"
      icon={<Calendar className="h-6 w-6" />}
    >
      <div className="space-y-6">
        <Card className="overflow-hidden rounded-xl border border-slate-200/90 shadow-sm">
          <CardHeader className="border-b border-slate-100 bg-slate-50/50 px-5 py-4 sm:px-6">
            <CardTitle className="text-base font-semibold text-slate-900">
              Calendar view
            </CardTitle>
            <CardDescription className="text-slate-500">
              View one day, upcoming, or past bookings across your team
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-5 p-5 sm:p-6">
            <div className="space-y-2">
              <Label className="text-xs font-medium text-slate-600">Show</Label>
              <Tabs
                value={rangeMode}
                onValueChange={(v) => setRangeMode(v as RangeMode)}
                className="w-full max-w-2xl"
              >
                <TabsList className="grid h-10 w-full grid-cols-3 bg-slate-100 p-1">
                  <TabsTrigger
                    value="day"
                    className="gap-1 text-xs sm:gap-1.5 sm:text-sm data-[state=active]:bg-white data-[state=active]:text-slate-900 data-[state=active]:shadow-sm"
                  >
                    <Calendar className="h-3.5 w-3.5 shrink-0" />
                    This day
                  </TabsTrigger>
                  <TabsTrigger
                    value="upcoming"
                    className="gap-1 text-xs sm:gap-1.5 sm:text-sm data-[state=active]:bg-white data-[state=active]:text-slate-900 data-[state=active]:shadow-sm"
                  >
                    <CalendarRange className="h-3.5 w-3.5 shrink-0" />
                    Upcoming
                  </TabsTrigger>
                  <TabsTrigger
                    value="past"
                    className="gap-1 text-xs sm:gap-1.5 sm:text-sm data-[state=active]:bg-white data-[state=active]:text-slate-900 data-[state=active]:shadow-sm"
                  >
                    <History className="h-3.5 w-3.5 shrink-0" />
                    Previous
                  </TabsTrigger>
                </TabsList>
              </Tabs>
              <p className="text-xs text-slate-500">{rangeModeHint(rangeMode)}</p>
            </div>

            <div className="flex flex-col gap-6 lg:flex-row lg:items-end lg:justify-between">
              <div
                className={cn(
                  "w-full max-w-xs space-y-2 transition-opacity",
                  rangeMode !== "day" && "pointer-events-none opacity-50"
                )}
              >
                <Label htmlFor="calendar-date" className="text-xs font-medium text-slate-600">
                  Date
                </Label>
                <DatePicker
                  date={date ? parseISO(date) : undefined}
                  onDateChange={(d) => setDate(d ? format(d, "yyyy-MM-dd") : date)}
                  placeholder="Select date"
                  disabled={rangeMode !== "day"}
                />
                <p className="text-xs text-slate-500">
                  {rangeMode !== "day"
                    ? "Only used for This day view"
                    : formattedDay}
                </p>
              </div>

              {!isStaffOnly ? (
                <div className="flex w-full flex-col gap-4 sm:w-auto sm:min-w-[280px]">
                  <div className="space-y-2">
                    <Label className="text-xs font-medium text-slate-600">View</Label>
                    <Tabs
                      value={viewMode}
                      onValueChange={(v) => {
                        const mode = v as "all" | "individual";
                        setViewMode(mode);
                        if (mode === "all") {
                          setEmployeeId("");
                        } else if (staff.length > 0) {
                          setEmployeeId((prev) => prev || staff[0].id);
                        }
                      }}
                      className="w-full"
                    >
                      <TabsList className="grid h-10 w-full grid-cols-2 bg-slate-100 p-1">
                        <TabsTrigger
                          value="all"
                          className="gap-1.5 data-[state=active]:bg-white data-[state=active]:text-slate-900 data-[state=active]:shadow-sm"
                        >
                          <Users className="h-3.5 w-3.5" />
                          All staff
                        </TabsTrigger>
                        <TabsTrigger
                          value="individual"
                          className="gap-1.5 data-[state=active]:bg-white data-[state=active]:text-slate-900 data-[state=active]:shadow-sm"
                        >
                          <User className="h-3.5 w-3.5" />
                          Individual
                        </TabsTrigger>
                      </TabsList>
                    </Tabs>
                  </div>

                  {viewMode === "individual" ? (
                    <div className="space-y-2">
                      <Label className="text-xs font-medium text-slate-600">Stylist</Label>
                      <Select value={employeeId || "__all__"} onValueChange={(v) => setEmployeeId(v === "__all__" ? "" : v)}>
                        <SelectTrigger className="h-10 w-full bg-white sm:w-[280px]">
                          <SelectValue placeholder="All stylists" />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="__all__">All stylists</SelectItem>
                          {staff.map((s) => (
                            <SelectItem key={s.id} value={s.id}>
                              {s.name}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>
                  ) : null}
                </div>
              ) : null}

              {hasActiveFilters ? (
                <Button
                  type="button"
                  variant="outline"
                  className="h-10 shrink-0 gap-1.5 border-slate-200 text-slate-700"
                  onClick={clearFilters}
                >
                  <X className="h-4 w-4" />
                  Clear filters
                </Button>
              ) : null}
            </div>
          </CardContent>
        </Card>

        {loadError && !data ? (
          <p className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">
            {loadError}
          </p>
        ) : null}

        <div className="flex items-center justify-between px-1">
          {fetching ? (
            <div className="flex items-center gap-2">
              <div className="h-4 w-4 animate-spin rounded-full border-2 border-slate-200 border-t-slate-600" />
              <p className="text-sm text-slate-500">Loading schedule…</p>
            </div>
          ) : (
            <p className="text-sm text-slate-600">
              <span className="font-semibold text-slate-900">{displayStaff.length}</span>
              {displayStaff.length === 1 ? " stylist" : " stylists"}
              <span className="mx-2 text-slate-300">·</span>
              <span className="font-semibold text-slate-900">{appointments.length}</span>
              {appointments.length === 1 ? " appointment" : " appointments"}
              <span className="ml-2 text-xs text-slate-400">
                {rangeModeSummary(
                  rangeMode,
                  formattedDay,
                  viewMode === "individual" && Boolean(employeeId)
                )}
              </span>
            </p>
          )}
        </div>

        {fetching ? (
          <SalonCalendarStaffGridSkeleton
            count={viewMode === "individual" ? 1 : Math.min(displayStaff.length || 3, 3)}
          />
        ) : displayStaff.length === 0 ? (
          <Card className="rounded-xl border border-slate-200/90 shadow-sm">
            <SalonEmptyState
              title="No stylists to show"
              description={
                viewMode === "individual"
                  ? "Select a stylist or switch to All staff."
                  : "Add staff members in the Staff section first."
              }
            />
          </Card>
        ) : (
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-2 xl:grid-cols-3">
            {displayStaff.map((member: any) => {
              const browseRange = rangeMode === "upcoming" || rangeMode === "past";
              const memberAppts = appointments
                .filter((a: any) => a.employee_id === member.id)
                .filter((a: any) =>
                  browseRange
                    ? true
                    : appointmentDayKey(a.appointment_date) === date.slice(0, 10)
                )
                .sort((a: any, b: any) => {
                  const dayCmp = appointmentDayKey(a.appointment_date).localeCompare(
                    appointmentDayKey(b.appointment_date)
                  );
                  const dir = rangeMode === "past" ? -1 : 1;
                  if (dayCmp !== 0) return dayCmp * dir;
                  return (
                    String(a.start_time).localeCompare(String(b.start_time)) * dir
                  );
                });
              const memberBlocks =
                rangeMode === "day"
                  ? blocks.filter((b: any) => b.employee_id === member.id)
                  : [];

              return (
                <Card
                  key={member.id}
                  className="overflow-hidden rounded-xl border border-slate-200/90 shadow-sm"
                >
                  <CardHeader className="border-b border-slate-100 bg-slate-50/40 px-4 py-3.5 sm:px-5">
                    <div className="flex items-center justify-between gap-2">
                      <CardTitle className="text-base font-semibold text-slate-900">
                        {member.name}
                      </CardTitle>
                      <span className="shrink-0 rounded-full bg-white px-2.5 py-0.5 text-xs font-medium text-slate-600 ring-1 ring-slate-200">
                        {memberAppts.length} booked
                      </span>
                    </div>
                  </CardHeader>
                  <CardContent className="space-y-2 p-4 sm:p-5">
                    {memberAppts.length === 0 && memberBlocks.length === 0 ? (
                      <p className="py-6 text-center text-sm text-slate-500">
                        {rangeMode === "upcoming"
                          ? "No upcoming bookings"
                          : rangeMode === "past"
                            ? "No previous bookings"
                            : "No bookings this day"}
                      </p>
                    ) : (
                      <>
                        {memberAppts.map((a: any) => {
                          const status = a.status as AppointmentStatus;
                          return (
                            <div
                              key={a.id}
                              className="rounded-lg border border-slate-200/80 bg-white p-3 shadow-sm transition-shadow hover:shadow-md"
                            >
                              <div className="flex flex-wrap items-start justify-between gap-2">
                                <div>
                                  {browseRange ? (
                                    <p className="mb-1 text-xs font-medium text-slate-600">
                                      {(() => {
                                        try {
                                          return format(
                                            parseISO(appointmentDayKey(a.appointment_date)),
                                            "EEE, d MMM yyyy"
                                          );
                                        } catch {
                                          return appointmentDayKey(a.appointment_date);
                                        }
                                      })()}
                                    </p>
                                  ) : null}
                                  <div className="flex items-center gap-1.5 text-sm font-semibold tabular-nums text-slate-900">
                                  <Clock className="h-3.5 w-3.5 text-slate-400" />
                                  {a.start_time}
                                  <span className="font-normal text-slate-400">–</span>
                                  {a.end_time}
                                  </div>
                                </div>
                                <SalonAppointmentStatusPill status={status} />
                              </div>
                              <p className="mt-2 font-medium text-slate-900">
                                {a.customer?.name ?? "Walk-in"}
                              </p>
                              <p className="mt-0.5 line-clamp-2 text-sm text-slate-500">
                                {formatAppointmentServices(a)}
                              </p>
                              <SalonAppointmentQuickActions
                                appointment={a}
                                onUpdated={() => load()}
                                className="mt-3"
                              />
                            </div>
                          );
                        })}
                        {memberBlocks.map((b: any) => (
                          <div
                            key={b.id}
                            className="rounded-lg border border-dashed border-slate-200 bg-slate-50 px-3 py-2.5 text-sm text-slate-600"
                          >
                            <span className="font-medium text-slate-700">Blocked</span>{" "}
                            {b.start_time}–{b.end_time}
                            {b.reason ? (
                              <span className="text-slate-500"> · {b.reason}</span>
                            ) : null}
                          </div>
                        ))}
                      </>
                    )}
                  </CardContent>
                </Card>
              );
            })}
          </div>
        )}
      </div>
    </SalonPageLayout>
  );
}
