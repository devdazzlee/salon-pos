"use client";

import { useEffect, useState } from "react";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { LoadingButton } from "@/components/ui/loading-button";
import { PageLoader } from "@/components/ui/page-loader";
import { Badge } from "@/components/ui/badge";
import { salonApi, STATUS_COLORS, STATUS_LABELS, unwrap, type AppointmentStatus } from "@/lib/salon-api";
import { SalonPageLayout } from "./salon-page-layout";
import { Clock } from "lucide-react";

export function MySchedule() {
  const today = new Date().toISOString().slice(0, 10);
  const [appointments, setAppointments] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [actionId, setActionId] = useState<string | null>(null);

  const load = async () => {
    setLoading(true);
    try {
      const res = await salonApi.appointments({ date: today });
      setAppointments(unwrap(res) ?? []);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  const updateStatus = async (id: string, status: AppointmentStatus) => {
    setActionId(id);
    try {
      await salonApi.updateStatus(id, status);
      await load();
    } finally {
      setActionId(null);
    }
  };

  return (
    <SalonPageLayout
      title="My Schedule"
      description="Your appointments for today"
      icon={<Clock className="h-6 w-6" />}
    >
    {loading && appointments.length === 0 ? (
      <PageLoader message="Loading your schedule..." />
    ) : (
    <div className="space-y-4 max-w-2xl">
      {appointments.length === 0 ? (
        <p className="text-gray-500">No appointments scheduled for today.</p>
      ) : (
        appointments.map((a) => (
          <Card key={a.id}>
            <CardContent className="p-4 space-y-2">
              <div className="flex justify-between">
                <span className="font-medium">
                  {a.start_time} – {a.end_time}
                </span>
                <Badge className={STATUS_COLORS[a.status as AppointmentStatus]}>
                  {STATUS_LABELS[a.status as AppointmentStatus]}
                </Badge>
              </div>
              <p>{a.customer?.name}</p>
              <p className="text-sm text-gray-500">{a.service?.name}</p>
              <div className="flex gap-2 pt-2">
                {a.status === "SCHEDULED" && (
                  <LoadingButton
                    size="sm"
                    onClick={() => updateStatus(a.id, "IN_PROGRESS")}
                    loading={actionId === a.id}
                    loadingText="Starting..."
                  >
                    Start Service
                  </LoadingButton>
                )}
                {a.status === "IN_PROGRESS" && (
                  <LoadingButton
                    size="sm"
                    variant="outline"
                    onClick={() => updateStatus(a.id, "COMPLETED")}
                    loading={actionId === a.id}
                    loadingText="Saving..."
                  >
                    Mark Complete
                  </LoadingButton>
                )}
                {a.status === "SCHEDULED" && (
                  <LoadingButton
                    size="sm"
                    variant="ghost"
                    onClick={() => updateStatus(a.id, "NO_SHOW")}
                    loading={actionId === a.id}
                    loadingText="..."
                    disabled={actionId === a.id}
                  >
                    No Show
                  </LoadingButton>
                )}
              </div>
            </CardContent>
          </Card>
        ))
      )}
    </div>
    )}
    </SalonPageLayout>
  );
}
