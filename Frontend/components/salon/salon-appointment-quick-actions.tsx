"use client";

import { LoadingButton } from "@/components/ui/loading-button";
import { salonApi, STATUS_LABELS, type AppointmentStatus } from "@/lib/salon-api";
import { useToast } from "@/hooks/use-toast";
import { useState } from "react";
import { Play, CheckCircle2 } from "lucide-react";
import { cn } from "@/lib/utils";

interface SalonAppointmentQuickActionsProps {
  appointment: { id: string; status: string };
  onUpdated?: () => void | Promise<void>;
  size?: "sm" | "default";
  className?: string;
}

export function SalonAppointmentQuickActions({
  appointment,
  onUpdated,
  size = "sm",
  className,
}: SalonAppointmentQuickActionsProps) {
  const { toast } = useToast();
  const [pending, setPending] = useState(false);
  const status = appointment.status as AppointmentStatus;

  const update = async (next: AppointmentStatus) => {
    setPending(true);
    try {
      await salonApi.updateStatus(appointment.id, next);
      toast({ title: `Status updated to ${STATUS_LABELS[next]}` });
      await onUpdated?.();
    } catch (e) {
      toast({
        title: "Could not update status",
        description: e instanceof Error ? e.message : "Please try again",
        variant: "destructive",
      });
    } finally {
      setPending(false);
    }
  };

  if (status !== "SCHEDULED" && status !== "IN_PROGRESS") return null;

  return (
    <div className={cn("flex flex-wrap gap-1.5", className)} onClick={(e) => e.stopPropagation()}>
      {status === "SCHEDULED" ? (
        <LoadingButton
          size={size}
          loading={pending}
          loadingText="Starting..."
          className="h-7 text-xs"
          onClick={() => update("IN_PROGRESS")}
        >
          <Play className="mr-1 h-3 w-3" />
          Start service
        </LoadingButton>
      ) : null}
      {status === "IN_PROGRESS" ? (
        <LoadingButton
          size={size}
          loading={pending}
          loadingText="Saving..."
          className="h-7 text-xs"
          onClick={() => update("COMPLETED")}
        >
          <CheckCircle2 className="mr-1 h-3 w-3" />
          Mark complete
        </LoadingButton>
      ) : null}
    </div>
  );
}
