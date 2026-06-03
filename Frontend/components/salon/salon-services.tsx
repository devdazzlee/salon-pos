"use client";

import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { LoadingButton } from "@/components/ui/loading-button";
import { useAsyncAction } from "@/hooks/use-async-action";
import { cn } from "@/lib/utils";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { useToast } from "@/hooks/use-toast";
import { salonApi, unwrap } from "@/lib/salon-api";
import {
  validateSalonServiceForm,
  type SalonServiceFormErrors,
} from "@/lib/validations/salon-service";
import { SalonPageLayout } from "./salon-page-layout";
import {
  SalonSectionCard,
  SalonTableWrap,
  SalonEmptyState,
  salonBtnPrimary,
} from "./salon-ui";
import { PageLoader } from "@/components/ui/page-loader";
import { Scissors, Plus, Pencil, Trash2 } from "lucide-react";

function FieldError({ message }: { message?: string }) {
  if (!message) return null;
  return <p className="text-sm text-red-600 mt-1">{message}</p>;
}

const emptyForm = {
  name: "",
  price: "",
  duration_minutes: "30",
  commission_rate: "40",
};

export function SalonServices() {
  const { toast } = useToast();
  const [loading, setLoading] = useState(true);
  const [services, setServices] = useState<any[]>([]);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [deleteId, setDeleteId] = useState<string | null>(null);
  const [editing, setEditing] = useState<any>(null);
  const [form, setForm] = useState(emptyForm);
  const [formErrors, setFormErrors] = useState<SalonServiceFormErrors>({});
  const saveAction = useAsyncAction();
  const deleteAction = useAsyncAction();

  const fetchServices = async () => {
    setLoading(true);
    try {
      const res = await salonApi.services(false);
      setServices(unwrap(res) ?? []);
    } catch {
      setServices([]);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchServices();
  }, []);

  const openCreate = () => {
    setEditing(null);
    setForm(emptyForm);
    setFormErrors({});
    setDialogOpen(true);
  };

  const openEdit = (s: any) => {
    setEditing(s);
    setForm({
      name: s.name,
      price: String(s.price ?? ""),
      duration_minutes: String(s.duration_minutes ?? ""),
      commission_rate: String(s.commission_rate ?? ""),
    });
    setFormErrors({});
    setDialogOpen(true);
  };

  const save = async () => {
    const validation = validateSalonServiceForm(form);
    if (!validation.success) {
      setFormErrors(validation.errors);
      return;
    }
    setFormErrors({});
    const payload = validation.data;

    await saveAction.run(async () => {
      try {
        if (editing) {
          await salonApi.updateService(editing.id, payload);
          toast({ title: "Service updated" });
        } else {
          await salonApi.createService(payload);
          toast({ title: "Service created" });
        }
        setDialogOpen(false);
        await fetchServices();
      } catch (e: any) {
        toast({
          title: e?.response?.data?.message || "Save failed",
          variant: "destructive",
        });
        throw e;
      }
    });
  };

  const confirmDelete = async () => {
    if (!deleteId) return;
    await deleteAction.run(async () => {
      await salonApi.deleteService(deleteId);
      toast({ title: "Service removed" });
      setDeleteId(null);
      await fetchServices();
    });
  };

  const clearFieldError = (key: keyof SalonServiceFormErrors) => {
    if (formErrors[key]) {
      setFormErrors((prev) => ({ ...prev, [key]: undefined }));
    }
  };

  return (
    <SalonPageLayout
      title="Services"
      description="Manage salon services, pricing, duration, and staff commission"
      icon={<Scissors className="h-6 w-6" />}
      actions={
        <Button className={salonBtnPrimary} onClick={openCreate}>
          <Plus className="mr-2 h-4 w-4" />
          Add Service
        </Button>
      }
    >
      {loading && services.length === 0 ? (
        <PageLoader message="Loading services..." />
      ) : (
        <SalonSectionCard
          title="Service catalog"
          description="Prices, duration, and stylist commission"
          className={cn(loading && "pointer-events-none opacity-60")}
        >
          {services.length === 0 ? (
            <SalonEmptyState
              title="No services yet"
              description="Add services clients can book and pay for."
              action={
                <Button className={salonBtnPrimary} onClick={openCreate}>
                  <Plus className="mr-2 h-4 w-4" />
                  Add service
                </Button>
              }
            />
          ) : (
          <SalonTableWrap>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Service</TableHead>
                  <TableHead>Price</TableHead>
                  <TableHead>Duration</TableHead>
                  <TableHead>Commission</TableHead>
                  <TableHead className="text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                  {services.map((s) => (
                    <TableRow key={s.id}>
                      <TableCell className="font-medium">{s.name}</TableCell>
                      <TableCell>Rs {Number(s.price).toLocaleString()}</TableCell>
                      <TableCell>{s.duration_minutes} min</TableCell>
                      <TableCell>{Number(s.commission_rate)}%</TableCell>
                      <TableCell className="text-right space-x-1">
                        <Button variant="ghost" size="icon" onClick={() => openEdit(s)}>
                          <Pencil className="h-4 w-4" />
                        </Button>
                        <Button
                          variant="ghost"
                          size="icon"
                          className="text-red-600"
                          onClick={() => setDeleteId(s.id)}
                        >
                          <Trash2 className="h-4 w-4" />
                        </Button>
                      </TableCell>
                    </TableRow>
                  ))}
              </TableBody>
            </Table>
          </SalonTableWrap>
          )}
        </SalonSectionCard>
      )}

      <Dialog
        open={dialogOpen}
        onOpenChange={(open) => {
          setDialogOpen(open);
          if (!open) setFormErrors({});
        }}
      >
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>{editing ? "Edit service" : "New service"}</DialogTitle>
          </DialogHeader>
          <form
            autoComplete="off"
            onSubmit={(e) => {
              e.preventDefault();
              save();
            }}
            className="grid gap-4 py-2"
          >
            <div className="space-y-2">
              <Label htmlFor="salon-service-name">Name *</Label>
              <Input
                id="salon-service-name"
                name="salon_service_name"
                autoComplete="off"
                value={form.name}
                onChange={(e) => {
                  setForm((f) => ({ ...f, name: e.target.value }));
                  clearFieldError("name");
                }}
                className={formErrors.name ? "border-red-500" : ""}
              />
              <FieldError message={formErrors.name} />
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="salon-service-price">Price (Rs) *</Label>
                <Input
                  id="salon-service-price"
                  name="salon_service_price"
                  type="number"
                  min={0}
                  step={1}
                  inputMode="decimal"
                  value={form.price}
                  onChange={(e) => {
                    setForm((f) => ({ ...f, price: e.target.value }));
                    clearFieldError("price");
                  }}
                  className={formErrors.price ? "border-red-500" : ""}
                />
                <FieldError message={formErrors.price} />
              </div>
              <div className="space-y-2">
                <Label htmlFor="salon-service-duration">Duration (min) *</Label>
                <Input
                  id="salon-service-duration"
                  name="salon_service_duration"
                  type="number"
                  min={15}
                  step={15}
                  inputMode="numeric"
                  value={form.duration_minutes}
                  onChange={(e) => {
                    setForm((f) => ({
                      ...f,
                      duration_minutes: e.target.value,
                    }));
                    clearFieldError("duration_minutes");
                  }}
                  className={formErrors.duration_minutes ? "border-red-500" : ""}
                />
                <FieldError message={formErrors.duration_minutes} />
              </div>
            </div>
            <div className="space-y-2">
              <Label htmlFor="salon-service-commission">Staff commission % *</Label>
              <Input
                id="salon-service-commission"
                name="salon_service_commission"
                type="number"
                min={0}
                max={100}
                inputMode="decimal"
                value={form.commission_rate}
                onChange={(e) => {
                  setForm((f) => ({
                    ...f,
                    commission_rate: e.target.value,
                  }));
                  clearFieldError("commission_rate");
                }}
                className={formErrors.commission_rate ? "border-red-500" : ""}
              />
              <FieldError message={formErrors.commission_rate} />
            </div>
            <DialogFooter className="pt-2 sm:pt-0">
              <Button
                type="button"
                variant="outline"
                onClick={() => setDialogOpen(false)}
                disabled={saveAction.loading}
              >
                Cancel
              </Button>
              <LoadingButton
                type="submit"
                className={salonBtnPrimary}
                loading={saveAction.loading}
                loadingText={editing ? "Saving..." : "Creating..."}
              >
                {editing ? "Save changes" : "Create service"}
              </LoadingButton>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <Dialog open={Boolean(deleteId)} onOpenChange={(o) => !o && setDeleteId(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Remove service?</DialogTitle>
          </DialogHeader>
          <p className="text-sm text-gray-600">
            Service will be deactivated and hidden from booking.
          </p>
          <DialogFooter>
            <Button variant="outline" onClick={() => setDeleteId(null)}>
              Cancel
            </Button>
            <LoadingButton
              variant="destructive"
              onClick={confirmDelete}
              loading={deleteAction.loading}
              loadingText="Removing..."
            >
              Remove
            </LoadingButton>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </SalonPageLayout>
  );
}
