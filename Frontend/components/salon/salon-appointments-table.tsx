"use client";

import { useEffect, useState } from "react";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { LoadingButton } from "@/components/ui/loading-button";
import { useAsyncAction } from "@/hooks/use-async-action";
import { cn } from "@/lib/utils";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { DatePicker } from "@/components/ui/date-picker";
import { format, parseISO } from "date-fns";
import { Badge } from "@/components/ui/badge";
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
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { useToast } from "@/hooks/use-toast";
import {
  salonApi,
  STATUS_COLORS,
  STATUS_LABELS,
  unwrap,
  type AppointmentStatus,
} from "@/lib/salon-api";
import { SalonAppointmentForm } from "./salon-appointment-form";
import { SalonFilterBar, SalonTableWrap } from "./salon-ui";
import { PageLoader } from "@/components/ui/page-loader";
import { MoreHorizontal, Pencil, XCircle, Play, UserX } from "lucide-react";

export function SalonAppointmentsTable() {
  const { toast } = useToast();
  const [loading, setLoading] = useState(true);
  const [appointments, setAppointments] = useState<any[]>([]);
  const [filterDate, setFilterDate] = useState("");
  const [filterStatus, setFilterStatus] = useState<string>("all");
  const [editAppt, setEditAppt] = useState<any>(null);
  const [cancelId, setCancelId] = useState<string | null>(null);
  const [actionId, setActionId] = useState<string | null>(null);
  const cancelAction = useAsyncAction();

  const load = async () => {
    setLoading(true);
    try {
      const params: Record<string, string> = {};
      if (filterDate) params.date = filterDate;
      if (filterStatus !== "all") params.status = filterStatus;
      const res = await salonApi.appointments(
        Object.keys(params).length ? params : { from: new Date().toISOString().slice(0, 10) }
      );
      setAppointments(unwrap(res) ?? []);
    } catch {
      setAppointments([]);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, [filterDate, filterStatus]);

  const updateStatus = async (id: string, status: AppointmentStatus) => {
    setActionId(id);
    try {
      await salonApi.updateStatus(id, status);
      toast({ title: `Marked as ${STATUS_LABELS[status]}` });
      await load();
    } finally {
      setActionId(null);
    }
  };

  const confirmCancel = async () => {
    if (!cancelId) return;
    await cancelAction.run(async () => {
      await salonApi.cancel(cancelId);
      toast({ title: "Appointment cancelled" });
      setCancelId(null);
      await load();
    });
  };

  const formatDate = (d: string) => {
    try {
      return new Date(d).toLocaleDateString(undefined, {
        weekday: "short",
        month: "short",
        day: "numeric",
      });
    } catch {
      return d;
    }
  };

  if (loading && appointments.length === 0) {
    return <PageLoader message="Loading appointments..." />;
  }

  return (
    <div className="space-y-4">
      <Card className="overflow-hidden shadow-sm">
        <SalonFilterBar className="!block !py-4">
          <div className="grid w-full grid-cols-1 items-end gap-4 sm:grid-cols-2 lg:grid-cols-[minmax(200px,1fr)_180px_auto]">
            <div className="space-y-1.5">
              <Label>Filter by date</Label>
              <DatePicker
                date={filterDate ? parseISO(filterDate) : undefined}
                onDateChange={(d) =>
                  setFilterDate(d ? format(d, "yyyy-MM-dd") : "")
                }
                placeholder="Filter date"
              />
            </div>
            <div className="space-y-1.5">
              <Label>Status</Label>
              <Select value={filterStatus} onValueChange={setFilterStatus}>
                <SelectTrigger className="h-10 w-full">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All</SelectItem>
                  {(Object.keys(STATUS_LABELS) as AppointmentStatus[]).map((s) => (
                    <SelectItem key={s} value={s}>
                      {STATUS_LABELS[s]}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <Button
              type="button"
              variant="outline"
              className="h-10 w-full sm:w-auto"
              onClick={() => {
                setFilterDate("");
                setFilterStatus("all");
              }}
            >
              Clear filters
            </Button>
          </div>
        </SalonFilterBar>

        <div
          className={cn(
            loading && appointments.length > 0 && "pointer-events-none opacity-60"
          )}
        >
          <SalonTableWrap>
          <Table>
            <TableHeader>
              <TableRow className="bg-gray-50">
                <TableHead>Date</TableHead>
                <TableHead>Time</TableHead>
                <TableHead>Client</TableHead>
                <TableHead>Service</TableHead>
                <TableHead>Staff</TableHead>
                <TableHead>Status</TableHead>
                <TableHead className="text-right w-16">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {appointments.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={7} className="text-center py-12 text-gray-500">
                    No appointments found. Create one from New Booking in the sidebar.
                  </TableCell>
                </TableRow>
              ) : (
                appointments.map((a) => (
                  <TableRow key={a.id}>
                    <TableCell className="font-medium">{formatDate(a.appointment_date)}</TableCell>
                    <TableCell>
                      {a.start_time} – {a.end_time}
                    </TableCell>
                    <TableCell>{a.customer?.name ?? "-"}</TableCell>
                    <TableCell>{a.service?.name ?? "-"}</TableCell>
                    <TableCell>{a.employee?.name ?? "-"}</TableCell>
                    <TableCell>
                      <Badge className={STATUS_COLORS[a.status as AppointmentStatus]}>
                        {STATUS_LABELS[a.status as AppointmentStatus]}
                      </Badge>
                    </TableCell>
                    <TableCell className="text-right">
                      {a.status !== "COMPLETED" && a.status !== "CANCELLED" && (
                        <DropdownMenu>
                          <DropdownMenuTrigger asChild>
                            <Button variant="ghost" size="icon" className="h-8 w-8">
                              <MoreHorizontal className="h-4 w-4" />
                            </Button>
                          </DropdownMenuTrigger>
                          <DropdownMenuContent align="end">
                            <DropdownMenuItem onClick={() => setEditAppt(a)}>
                              <Pencil className="mr-2 h-4 w-4" />
                              Edit
                            </DropdownMenuItem>
                            {a.status === "SCHEDULED" && (
                              <>
                                <DropdownMenuItem
                              disabled={actionId === a.id}
                              onClick={() => updateStatus(a.id, "IN_PROGRESS")}
                            >
                                  <Play className="mr-2 h-4 w-4" />
                                  Start service
                                </DropdownMenuItem>
                                <DropdownMenuItem onClick={() => updateStatus(a.id, "NO_SHOW")}>
                                  <UserX className="mr-2 h-4 w-4" />
                                  No show
                                </DropdownMenuItem>
                              </>
                            )}
                            <DropdownMenuItem
                              className="text-red-600"
                              onClick={() => setCancelId(a.id)}
                            >
                              <XCircle className="mr-2 h-4 w-4" />
                              Cancel
                            </DropdownMenuItem>
                          </DropdownMenuContent>
                        </DropdownMenu>
                      )}
                    </TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
          </SalonTableWrap>
        </div>
      </Card>

      <Dialog open={Boolean(editAppt)} onOpenChange={(o) => !o && setEditAppt(null)}>
        <DialogContent className="max-w-4xl max-h-[90vh] overflow-y-auto">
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
                service_id: editAppt.service_id,
                employee_id: editAppt.employee_id,
                appointment_date: new Date(editAppt.appointment_date).toISOString().slice(0, 10),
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
          <p className="text-sm text-gray-600">This cannot be undone. The slot will become available again.</p>
          <DialogFooter>
            <Button variant="outline" onClick={() => setCancelId(null)}>Keep</Button>
            <LoadingButton
              variant="destructive"
              onClick={confirmCancel}
              loading={cancelAction.loading}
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
