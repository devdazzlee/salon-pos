"use client";



import { useCallback, useEffect, useRef, useState } from "react";

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

import { Button } from "@/components/ui/button";

import { Label } from "@/components/ui/label";

import { DatePicker } from "@/components/ui/date-picker";

import { format, parseISO } from "date-fns";

import { Badge } from "@/components/ui/badge";

import {

  Select,

  SelectContent,

  SelectItem,

  SelectTrigger,

  SelectValue,

} from "@/components/ui/select";

import {

  salonApi,

  STATUS_COLORS,

  STATUS_LABELS,

  unwrap,

  type AppointmentStatus,

} from "@/lib/salon-api";

import { normalizeUserRole } from "@/lib/role-utils";

import { getApiErrorMessage } from "@/lib/api-error";

import { useToast } from "@/hooks/use-toast";

import { SalonPageLayout } from "./salon-page-layout";

import { Calendar } from "lucide-react";

import { PageLoader } from "@/components/ui/page-loader";

import { LoadingSpinner } from "@/components/ui/loading-spinner";



export function SalonCalendar() {

  const { toast } = useToast();

  const [date, setDate] = useState(new Date().toISOString().slice(0, 10));

  const [viewMode, setViewMode] = useState<"all" | "individual">("all");

  const [employeeId, setEmployeeId] = useState<string>("");

  const [data, setData] = useState<any>(null);

  const [staff, setStaff] = useState<any[]>([]);

  const [initialLoading, setInitialLoading] = useState(true);

  const [refreshing, setRefreshing] = useState(false);

  const [loadError, setLoadError] = useState<string | null>(null);



  const role = normalizeUserRole(

    typeof window !== "undefined" ? localStorage.getItem("role") : null

  );

  const isStaffOnly = role === "STAFF";



  const load = useCallback(async (isInitial: boolean) => {

    if (isInitial) {

      setInitialLoading(true);

    } else {

      setRefreshing(true);

    }

    setLoadError(null);

    try {

      const emp = viewMode === "individual" && employeeId ? employeeId : undefined;

      const [staffRes, calRes] = await Promise.all([

        salonApi.staff(),

        salonApi.calendar(date, emp),

      ]);

      const staffList = unwrap(staffRes) ?? [];

      const payload = unwrap(calRes) as any;

      setStaff(staffList.length > 0 ? staffList : (payload?.staff ?? []));

      setData(payload);

    } catch (e) {

      const msg = getApiErrorMessage(e, "Failed to load calendar");

      setLoadError(msg);

      if (isInitial) {

        setData(null);

      }

      toast({ title: msg, variant: "destructive" });

    } finally {

      setInitialLoading(false);

      setRefreshing(false);

    }

  }, [date, viewMode, employeeId]);



  const firstLoad = useRef(true);

  useEffect(() => {

    const isInitial = firstLoad.current;

    firstLoad.current = false;

    void load(isInitial);

  }, [date, viewMode, employeeId, load]);



  const appointments = data?.appointments ?? [];

  const blocks = data?.blocks ?? [];

  const displayStaff =

    viewMode === "individual" && employeeId

      ? staff.filter((s) => s.id === employeeId)

      : staff;



  if (initialLoading) {

    return (

      <SalonPageLayout

        title="Staff Calendar"

        description="View booked, available, and blocked slots by stylist"

        icon={<Calendar className="h-6 w-6" />}

      >

        <PageLoader message="Loading calendar..." />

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

        <Card className="shadow-sm">

          <CardContent className="flex flex-wrap gap-3 items-end p-4">

            <div className="space-y-1.5 min-w-[200px]">

              <Label>Date</Label>

              <DatePicker

                date={date ? parseISO(date) : undefined}

                onDateChange={(d) => setDate(d ? format(d, "yyyy-MM-dd") : "")}

                placeholder="Pick a date"

              />

            </div>

            {!isStaffOnly && (

              <>

                <div className="flex gap-2">

                  <Button

                    size="sm"

                    variant={viewMode === "all" ? "default" : "outline"}

                    className={viewMode === "all" ? "bg-violet-600 hover:bg-violet-700" : ""}

                    onClick={() => setViewMode("all")}

                  >

                    All Staff

                  </Button>

                  <Button

                    size="sm"

                    variant={viewMode === "individual" ? "default" : "outline"}

                    className={viewMode === "individual" ? "bg-violet-600 hover:bg-violet-700" : ""}

                    onClick={() => setViewMode("individual")}

                  >

                    Individual

                  </Button>

                </div>

                {viewMode === "individual" && (

                  <Select value={employeeId} onValueChange={setEmployeeId}>

                    <SelectTrigger className="w-48">

                      <SelectValue placeholder="Select staff" />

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

              </>

            )}

          </CardContent>

        </Card>



        {loadError && !data && (

          <p className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">

            {loadError}

          </p>

        )}



        {refreshing && (

          <div className="flex items-center gap-2 text-sm text-slate-500">

            <LoadingSpinner size="sm" />

            Updating calendar...

          </div>

        )}



        <div

          className={`grid grid-cols-1 gap-4 lg:grid-cols-2 xl:grid-cols-3 ${

            refreshing ? "pointer-events-none opacity-60" : ""

          }`}

        >

          {displayStaff.map((member: any) => {

            const memberAppts = appointments.filter((a: any) => a.employee_id === member.id);

            const memberBlocks = blocks.filter((b: any) => b.employee_id === member.id);



            return (

              <Card key={member.id}>

                <CardHeader className="pb-2">

                  <CardTitle className="text-lg">{member.name}</CardTitle>

                </CardHeader>

                <CardContent className="space-y-2">

                  {memberAppts.length === 0 && memberBlocks.length === 0 ? (

                    <p className="text-sm text-gray-500">No bookings</p>

                  ) : (

                    <>

                      {memberAppts.map((a: any) => (

                        <div

                          key={a.id}

                          className="p-2 rounded border bg-blue-50/50 text-sm"

                        >

                          <div className="flex justify-between">

                            <span className="font-medium">

                              {a.start_time} – {a.end_time}

                            </span>

                            <Badge className={STATUS_COLORS[a.status as AppointmentStatus]}>

                              {STATUS_LABELS[a.status as AppointmentStatus]}

                            </Badge>

                          </div>

                          <p>{a.customer?.name}</p>

                          <p className="text-gray-500">{a.service?.name}</p>

                        </div>

                      ))}

                      {memberBlocks.map((b: any) => (

                        <div

                          key={b.id}

                          className="p-2 rounded border bg-gray-100 text-sm text-gray-600"

                        >

                          Blocked {b.start_time}–{b.end_time}

                          {b.reason ? ` · ${b.reason}` : null}

                        </div>

                      ))}

                    </>

                  )}

                </CardContent>

              </Card>

            );

          })}

        </div>

      </div>

    </SalonPageLayout>

  );

}

