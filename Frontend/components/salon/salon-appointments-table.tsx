"use client";

import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { LoadingButton } from "@/components/ui/loading-button";
import { useAsyncAction } from "@/hooks/use-async-action";
import { cn } from "@/lib/utils";
import { Label } from "@/components/ui/label";
import { DatePicker } from "@/components/ui/date-picker";
import { format, parseISO } from "date-fns";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { useToast } from "@/hooks/use-toast";
import {
  salonApi,
  STATUS_LABELS,
  unwrap,
  type AppointmentStatus,
} from "@/lib/salon-api";
import { SalonAppointmentForm } from "./salon-appointment-form";
import { getAppointmentServiceIds } from "@/lib/appointment-display";
import { SalonEmptyState, SalonFilterBar, SalonTableWrap } from "./salon-ui";
import { SalonAppointmentStatusPill } from "./salon-appointment-status-pill";
import { SalonAppointmentsTableSkeleton } from "./salon-skeletons";
import { LoadingSpinner } from "@/components/ui/loading-spinner";
import {
  SalonAppointmentDetailDialog,
  type AppointmentActionKey,
} from "./salon-appointment-detail-dialog";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { normalizeUserRole } from "@/lib/role-utils";
import {
  MoreHorizontal,
  Pencil,
  XCircle,
  Play,
  UserX,
  CheckCircle2,
  Eye,
  Clock,
  User,
  Scissors,
  CalendarRange,
  History,
} from "lucide-react";

type ListPeriod = "upcoming" | "past";

function todayKey() {
  return new Date().toISOString().slice(0, 10);
}

function serviceLineNames(appt: any): string[] {
  const lines = appt.appointment_services;
  if (lines?.length) {
    return lines
      .map((l: { service?: { name?: string } }) => l.service?.name)
      .filter((n: string | undefined): n is string => Boolean(n));
  }
  return appt.service?.name ? [appt.service.name] : [];
}

function AppointmentServicesCell({ appt }: { appt: any }) {
  const names = serviceLineNames(appt);
  if (names.length === 0) {
    return <span className="text-sm text-slate-400">—</span>;
  }
  const shown = names.slice(0, 2);
  const extra = names.length - shown.length;
  return (
    <div className="max-w-[14rem] space-y-0.5">
      {shown.map((name) => (
        <p key={name} className="truncate text-sm text-slate-700">
          {name}
        </p>
      ))}
      {extra > 0 ? (
        <p className="text-xs font-medium text-slate-400">+{extra} more</p>
      ) : null}
    </div>
  );
}

function AppointmentWhenCell({
  dateStr,
  startTime,
  endTime,
}: {
  dateStr: string;
  startTime: string;
  endTime: string;
}) {
  try {
    const d = new Date(dateStr);
    const dayLine = d.toLocaleDateString(undefined, {
      weekday: "short",
      month: "short",
      day: "numeric",
    });
    return (
      <div className="min-w-[9.5rem]">
        <p className="whitespace-nowrap text-sm font-semibold text-slate-900">{dayLine}</p>
        <p className="mt-1 flex items-center gap-1.5 whitespace-nowrap text-sm tabular-nums text-slate-600">
          <Clock className="h-3.5 w-3.5 shrink-0 text-slate-400" />
          {startTime}
          <span className="text-slate-300">–</span>
          {endTime}
        </p>
      </div>
    );
  } catch {
    return (
      <span className="whitespace-nowrap text-sm text-slate-700">
        {dateStr} · {startTime}–{endTime}
      </span>
    );
  }
}

type PendingAction = {
  id: string;
  key: AppointmentActionKey;
};

export function SalonAppointmentsTable() {
  const { toast } = useToast();
  const [loading, setLoading] = useState(true);
  const [fetching, setFetching] = useState(false);
  const [appointments, setAppointments] = useState<any[]>([]);
  const [period, setPeriod] = useState<ListPeriod>("upcoming");
  const [filterDate, setFilterDate] = useState("");
  const [filterEmployeeId, setFilterEmployeeId] = useState("");
  const [filterStatus, setFilterStatus] = useState<string>("all");
  const [staff, setStaff] = useState<{ id: string; name: string }[]>([]);
  const [editAppt, setEditAppt] = useState<any>(null);

  const role = normalizeUserRole(
    typeof window !== "undefined" ? localStorage.getItem("role") : null
  );
  const isStaffOnly = role === "STAFF";
  const [detailAppt, setDetailAppt] = useState<any>(null);
  const [cancelId, setCancelId] = useState<string | null>(null);
  const [pending, setPending] = useState<PendingAction | null>(null);
  const cancelAction = useAsyncAction();
  const appointmentsRef = useRef<any[]>([]);
  appointmentsRef.current = appointments;

  const load = useCallback(async () => {
    const isFirst = appointmentsRef.current.length === 0;
    if (isFirst) setLoading(true);
    else setFetching(true);
    try {
      const params: Record<string, string> = {};
      if (filterDate) {
        params.date = filterDate;
      } else if (period === "upcoming") {
        params.from = todayKey();
      } else if (period === "past") {
        params.before = todayKey();
      }
      if (filterStatus !== "all") params.status = filterStatus;
      if (!isStaffOnly && filterEmployeeId) params.employee_id = filterEmployeeId;
      const res = await salonApi.appointments(params);
      setAppointments(unwrap(res) ?? []);
    } catch {
      setAppointments([]);
      toast({
        title: "Could not load appointments",
        description: "Check your connection and try again.",
        variant: "destructive",
      });
    } finally {
      setLoading(false);
      setFetching(false);
    }
  }, [filterDate, filterEmployeeId, filterStatus, isStaffOnly, period, toast]);

  useEffect(() => {
    if (isStaffOnly) return;
    salonApi
      .staff()
      .then((res) => setStaff(unwrap(res) ?? []))
      .catch(() => setStaff([]));
  }, [isStaffOnly]);

  useEffect(() => {
    load();
  }, [load]);

  useEffect(() => {
    if (!detailAppt) return;
    const fresh = appointments.find((a) => a.id === detailAppt.id);
    if (fresh) setDetailAppt(fresh);
  }, [appointments, detailAppt?.id]);

  const runStatusUpdate = async (
    appt: any,
    status: AppointmentStatus,
    key: AppointmentActionKey
  ) => {
    setPending({ id: appt.id, key });
    try {
      await salonApi.updateStatus(appt.id, status);
      toast({ title: `Status updated to ${STATUS_LABELS[status]}` });
      await load();
      if (detailAppt?.id === appt.id) {
        setDetailAppt({ ...appt, status });
      }
    } catch (e) {
      toast({
        title: "Action failed",
        description: e instanceof Error ? e.message : "Please try again",
        variant: "destructive",
      });
    } finally {
      setPending(null);
    }
  };

  const confirmCancel = async () => {
    if (!cancelId) return;
    const id = cancelId;
    setPending({ id, key: "cancel" });
    try {
      await cancelAction.run(async () => {
        await salonApi.cancel(id);
        toast({ title: "Appointment cancelled" });
        setCancelId(null);
        if (detailAppt?.id === id) setDetailAppt(null);
        await load();
      });
    } catch (e) {
      toast({
        title: "Cancel failed",
        description: e instanceof Error ? e.message : "Please try again",
        variant: "destructive",
      });
    } finally {
      setPending(null);
    }
  };

  const isRowBusy = (id: string) => pending?.id === id;
  const pendingKeyFor = (id: string) =>
    pending?.id === id ? pending.key : null;

  const openEdit = (a: any) => {
    setDetailAppt(null);
    setEditAppt(a);
  };

  const menuAction = (
    appt: any,
    key: AppointmentActionKey,
    label: string,
    icon: ReactNode,
    onRun: () => void,
    className?: string
  ) => {
    const busy = pending?.id === appt.id && pending.key === key;
    return (
      <DropdownMenuItem
        className={className}
        disabled={!!pending}
        onSelect={(e) => {
          e.preventDefault();
          onRun();
        }}
      >
        {busy ? (
          <LoadingSpinner size="sm" className="mr-2 shrink-0" />
        ) : (
          <span className="mr-2 inline-flex h-4 w-4 shrink-0 items-center justify-center">
            {icon}
          </span>
        )}
        {busy ? `${label}...` : label}
      </DropdownMenuItem>
    );
  };

  const hasFilters =
    Boolean(filterDate) ||
    Boolean(filterEmployeeId) ||
    filterStatus !== "all" ||
    period !== "upcoming";

  const selectedStaffName = staff.find((s) => s.id === filterEmployeeId)?.name;

  const periodLabel = [
    filterDate
      ? `on ${filterDate}`
      : period === "past"
        ? "before today"
        : "from today",
    selectedStaffName ? `· ${selectedStaffName}` : null,
  ]
    .filter(Boolean)
    .join(" ");
  const showTableSkeleton = (loading || fetching) && appointments.length === 0;

  return (
    <div className="space-y-4">
      <Card className="overflow-hidden rounded-xl border border-slate-200/90 shadow-sm">
        <SalonFilterBar className="!block !bg-slate-50/60 !py-4">
          <div className="mb-4 space-y-2">
            <Label className="text-xs font-medium text-slate-600">Show</Label>
            <Tabs
              value={period}
              onValueChange={(v) => {
                setPeriod(v as ListPeriod);
                if (v === "past") setFilterDate("");
              }}
              className="max-w-md"
            >
              <TabsList className="grid h-10 w-full grid-cols-2 bg-slate-100 p-1">
                <TabsTrigger
                  value="upcoming"
                  className="gap-1 text-xs sm:text-sm data-[state=active]:bg-white data-[state=active]:shadow-sm"
                >
                  <CalendarRange className="h-3.5 w-3.5" />
                  Upcoming
                </TabsTrigger>
                <TabsTrigger
                  value="past"
                  className="gap-1 text-xs sm:text-sm data-[state=active]:bg-white data-[state=active]:shadow-sm"
                >
                  <History className="h-3.5 w-3.5" />
                  Previous
                </TabsTrigger>
              </TabsList>
            </Tabs>
          </div>
          <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
            <div
              className={cn(
                "grid w-full grid-cols-1 gap-4 sm:grid-cols-2",
                isStaffOnly ? "lg:max-w-xl lg:grid-cols-2" : "lg:max-w-3xl lg:grid-cols-3"
              )}
            >
              <div className="space-y-1.5">
                <Label className="text-xs font-medium text-slate-600">Date</Label>
                <DatePicker
                  date={filterDate ? parseISO(filterDate) : undefined}
                  onDateChange={(d) => {
                    const next = d ? format(d, "yyyy-MM-dd") : "";
                    setFilterDate(next);
                    if (next) setPeriod("upcoming");
                  }}
                  placeholder="Pick a specific day"
                />
              </div>
              {!isStaffOnly ? (
                <div className="space-y-1.5">
                  <Label className="text-xs font-medium text-slate-600">Stylist</Label>
                  <Select
                    value={filterEmployeeId || "__all__"}
                    onValueChange={(v) =>
                      setFilterEmployeeId(v === "__all__" ? "" : v)
                    }
                  >
                    <SelectTrigger className="h-10 w-full bg-white">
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
              <div className="space-y-1.5">
                <Label className="text-xs font-medium text-slate-600">Status</Label>
                <Select value={filterStatus} onValueChange={setFilterStatus}>
                  <SelectTrigger className="h-10 w-full bg-white">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">All statuses</SelectItem>
                    {(Object.keys(STATUS_LABELS) as AppointmentStatus[]).map((s) => (
                      <SelectItem key={s} value={s}>
                        {STATUS_LABELS[s]}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>
            {hasFilters ? (
              <Button
                type="button"
                variant="ghost"
                className="h-10 shrink-0 text-slate-600"
                onClick={() => {
                  setPeriod("upcoming");
                  setFilterDate("");
                  setFilterEmployeeId("");
                  setFilterStatus("all");
                }}
              >
                Clear filters
              </Button>
            ) : null}
          </div>
        </SalonFilterBar>

        <div className="flex items-center justify-between border-b border-slate-100 bg-white px-5 py-3">
          {fetching ? (
            <div className="flex items-center gap-2 text-sm text-slate-500">
              <LoadingSpinner size="sm" />
              Updating list…
            </div>
          ) : (
            <p className="text-sm text-slate-600">
              <span className="font-semibold text-slate-900">{appointments.length}</span>
              {appointments.length === 1 ? " appointment" : " appointments"}
              <span className="ml-1 text-xs text-slate-400">({periodLabel})</span>
            </p>
          )}
          <p className="hidden text-xs text-slate-400 sm:block">
            Click a row for details
          </p>
        </div>

        <SalonTableWrap>
          {showTableSkeleton ? (
            <SalonAppointmentsTableSkeleton rows={6} />
          ) : appointments.length === 0 ? (
            <SalonEmptyState
              title="No appointments found"
              description={
                hasFilters
                  ? "Try changing your filters or pick another date."
                  : "Create a booking from New Booking in the sidebar."
              }
            />
          ) : (
            <div className={cn(fetching && "pointer-events-none opacity-50")}>
            <Table className="salon-appointments-table w-full min-w-[48rem] table-fixed">
              <colgroup>
                <col className="w-[12rem] min-w-[12rem]" />
                <col className="w-[9.5rem] min-w-[9.5rem]" />
                <col />
                <col className="w-[7.5rem]" />
                <col className="w-[8.5rem] min-w-[8.5rem]" />
                <col className="w-[10.5rem] min-w-[10.5rem]" />
              </colgroup>
              <TableHeader>
                <TableRow className="hover:bg-transparent">
                  <TableHead>When</TableHead>
                  <TableHead>Client</TableHead>
                  <TableHead>Services</TableHead>
                  <TableHead className="hidden md:table-cell">Stylist</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead className="text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {appointments.map((a) => {
                    const status = a.status as AppointmentStatus;
                    const busy = isRowBusy(a.id);
                    const canManage =
                      status !== "COMPLETED" && status !== "CANCELLED";

                    return (
                      <TableRow
                        key={a.id}
                        data-selected={detailAppt?.id === a.id}
                        className={cn(
                          busy && "opacity-60",
                          "group cursor-pointer"
                        )}
                        onClick={() => setDetailAppt(a)}
                      >
                        <TableCell className="align-top">
                          <AppointmentWhenCell
                            dateStr={a.appointment_date}
                            startTime={a.start_time}
                            endTime={a.end_time}
                          />
                        </TableCell>
                        <TableCell className="align-top">
                          <p
                            className="flex max-w-[9.5rem] items-center gap-1.5 truncate font-semibold text-slate-900"
                            title={a.customer?.name ?? "Walk-in"}
                          >
                            <User className="h-3.5 w-3.5 shrink-0 text-slate-400" />
                            <span className="truncate">{a.customer?.name ?? "Walk-in"}</span>
                          </p>
                        </TableCell>
                        <TableCell>
                          <div className="flex gap-2">
                            <Scissors className="mt-0.5 hidden h-3.5 w-3.5 shrink-0 text-slate-400 lg:block" />
                            <AppointmentServicesCell appt={a} />
                          </div>
                        </TableCell>
                        <TableCell className="hidden md:table-cell">
                          <span className="text-sm text-slate-700">
                            {a.employee?.name ?? "—"}
                          </span>
                        </TableCell>
                        <TableCell>
                          {busy ? (
                            <span className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-500">
                              <LoadingSpinner size="sm" />
                              Updating
                            </span>
                          ) : (
                            <SalonAppointmentStatusPill status={status} />
                          )}
                        </TableCell>
                        <TableCell
                          className="text-right"
                          onClick={(e) => e.stopPropagation()}
                        >
                          <div className="flex items-center justify-end gap-1">
                            {busy ? (
                              <LoadingSpinner size="sm" />
                            ) : (
                              <>
                                {status === "SCHEDULED" ? (
                                  <LoadingButton
                                    size="sm"
                                    variant="outline"
                                    className="hidden h-8 border-slate-200 px-2.5 text-xs font-medium sm:inline-flex"
                                    loading={
                                      pending?.id === a.id && pending.key === "start"
                                    }
                                    loadingText="…"
                                    disabled={!!pending}
                                    onClick={() =>
                                      runStatusUpdate(a, "IN_PROGRESS", "start")
                                    }
                                  >
                                    <Play className="mr-1 h-3 w-3" />
                                    Start
                                  </LoadingButton>
                                ) : null}
                                {status === "IN_PROGRESS" ? (
                                  <LoadingButton
                                    size="sm"
                                    className="hidden h-8 bg-slate-800 px-2.5 text-xs hover:bg-slate-900 sm:inline-flex"
                                    loading={
                                      pending?.id === a.id && pending.key === "complete"
                                    }
                                    loadingText="…"
                                    disabled={!!pending}
                                    onClick={() =>
                                      runStatusUpdate(a, "COMPLETED", "complete")
                                    }
                                  >
                                    <CheckCircle2 className="mr-1 h-3 w-3" />
                                    Done
                                  </LoadingButton>
                                ) : null}
                                <Button
                                  type="button"
                                  variant="ghost"
                                  size="icon"
                                  className="h-8 w-8 text-slate-500 opacity-70 group-hover:opacity-100"
                                  aria-label="View details"
                                  onClick={() => setDetailAppt(a)}
                                >
                                  <Eye className="h-4 w-4" />
                                </Button>
                                <DropdownMenu>
                              <DropdownMenuTrigger asChild>
                                <Button
                                  variant="ghost"
                                  size="icon"
                                  className="h-8 w-8 text-slate-500"
                                  aria-label="More actions"
                                >
                                  <MoreHorizontal className="h-4 w-4" />
                                </Button>
                              </DropdownMenuTrigger>
                              <DropdownMenuContent align="end" className="w-52">
                                <DropdownMenuLabel>Actions</DropdownMenuLabel>
                                <DropdownMenuItem
                                  onSelect={(e) => {
                                    e.preventDefault();
                                    setDetailAppt(a);
                                  }}
                                >
                                  <Eye className="mr-2 h-4 w-4" />
                                  View details
                                </DropdownMenuItem>
                                {canManage ? (
                                  <>
                                    <DropdownMenuSeparator />
                                    <DropdownMenuItem
                                      onSelect={(e) => {
                                        e.preventDefault();
                                        openEdit(a);
                                      }}
                                    >
                                      <Pencil className="mr-2 h-4 w-4" />
                                      Edit appointment
                                    </DropdownMenuItem>
                                    <DropdownMenuSeparator />
                                    <DropdownMenuLabel className="text-xs font-normal text-slate-500">
                                      Change status
                                    </DropdownMenuLabel>
                                    {status === "SCHEDULED" &&
                                      menuAction(
                                        a,
                                        "start",
                                        "Start service",
                                        <Play className="h-4 w-4" />,
                                        () =>
                                          runStatusUpdate(a, "IN_PROGRESS", "start")
                                      )}
                                    {status === "IN_PROGRESS" &&
                                      menuAction(
                                        a,
                                        "complete",
                                        "Mark complete",
                                        <CheckCircle2 className="h-4 w-4" />,
                                        () =>
                                          runStatusUpdate(a, "COMPLETED", "complete")
                                      )}
                                    {status === "SCHEDULED" &&
                                      menuAction(
                                        a,
                                        "no_show",
                                        "Mark no show",
                                        <UserX className="h-4 w-4" />,
                                        () => runStatusUpdate(a, "NO_SHOW", "no_show")
                                      )}
                                    <DropdownMenuSeparator />
                                    <DropdownMenuItem
                                      className="text-red-600 focus:text-red-600"
                                      onSelect={(e) => {
                                        e.preventDefault();
                                        setCancelId(a.id);
                                      }}
                                    >
                                      <XCircle className="mr-2 h-4 w-4" />
                                      Cancel appointment
                                    </DropdownMenuItem>
                                  </>
                                ) : (
                                  <DropdownMenuItem
                                    disabled
                                    className="text-xs text-slate-400"
                                  >
                                    No status changes available
                                  </DropdownMenuItem>
                                )}
                              </DropdownMenuContent>
                            </DropdownMenu>
                              </>
                            )}
                          </div>
                        </TableCell>
                      </TableRow>
                    );
                  })}
              </TableBody>
            </Table>
            </div>
          )}
        </SalonTableWrap>
      </Card>

      <SalonAppointmentDetailDialog
        appointment={detailAppt}
        open={Boolean(detailAppt)}
        onOpenChange={(o) => !o && setDetailAppt(null)}
        pendingAction={detailAppt ? pendingKeyFor(detailAppt.id) : null}
        onStart={
          detailAppt?.status === "SCHEDULED"
            ? () => runStatusUpdate(detailAppt, "IN_PROGRESS", "start")
            : undefined
        }
        onComplete={
          detailAppt?.status === "IN_PROGRESS"
            ? () => runStatusUpdate(detailAppt, "COMPLETED", "complete")
            : undefined
        }
        onNoShow={
          detailAppt?.status === "SCHEDULED"
            ? () => runStatusUpdate(detailAppt, "NO_SHOW", "no_show")
            : undefined
        }
        onEdit={
          detailAppt &&
          detailAppt.status !== "COMPLETED" &&
          detailAppt.status !== "CANCELLED"
            ? () => openEdit(detailAppt)
            : undefined
        }
        onCancel={
          detailAppt &&
          detailAppt.status !== "COMPLETED" &&
          detailAppt.status !== "CANCELLED"
            ? () => {
                setCancelId(detailAppt.id);
              }
            : undefined
        }
      />

      <Dialog open={Boolean(editAppt)} onOpenChange={(o) => !o && setEditAppt(null)}>
        <DialogContent className="max-h-[90vh] max-w-4xl overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Edit appointment</DialogTitle>
          </DialogHeader>
          {editAppt && (
            <SalonAppointmentForm
              initial={{
                id: editAppt.id,
                customer_id: editAppt.customer_id,
                client_name: editAppt.customer?.name,
                client_phone:
                  editAppt.customer?.phone_number || editAppt.customer?.mobile_number,
                service_ids: getAppointmentServiceIds(editAppt),
                employee_id: editAppt.employee_id,
                appointment_date: new Date(editAppt.appointment_date)
                  .toISOString()
                  .slice(0, 10),
                start_time: editAppt.start_time,
                booking_source: editAppt.booking_source,
                notes: editAppt.notes,
              }}
              onSuccess={() => {
                setEditAppt(null);
                load();
              }}
            />
          )}
        </DialogContent>
      </Dialog>

      <Dialog open={Boolean(cancelId)} onOpenChange={(o) => !o && setCancelId(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Cancel appointment?</DialogTitle>
          </DialogHeader>
          <p className="text-sm text-slate-600">
            This cannot be undone. The slot will become available again.
          </p>
          <DialogFooter>
            <Button variant="outline" onClick={() => setCancelId(null)}>
              Keep
            </Button>
            <LoadingButton
              variant="destructive"
              onClick={confirmCancel}
              loading={cancelAction.loading || pending?.key === "cancel"}
              loadingText="Cancelling..."
            >
              Cancel appointment
            </LoadingButton>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
