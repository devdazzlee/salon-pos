"use client";

import { useEffect, useMemo, useState } from "react";
import { Button } from "@/components/ui/button";
import { LoadingButton } from "@/components/ui/loading-button";
import { useAsyncAction } from "@/hooks/use-async-action";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { DatePicker } from "@/components/ui/date-picker";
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
import apiClient from "@/lib/apiClient";
import {
  validateSalonStaffForm,
  buildSalonStaffApiPayload,
  type SalonStaffFormErrors,
} from "@/lib/validations/salon-staff";
import {
  EmployeeDesignationField,
  type EmployeeDesignation,
} from "@/components/employee-designation-field";
import { SalonPageLayout } from "./salon-page-layout";
import {
  SalonSectionCard,
  SalonFilterBar,
  SalonTableWrap,
  SalonEmptyState,
  salonBtnPrimary,
} from "./salon-ui";
import { PageLoader } from "@/components/ui/page-loader";
import { UserCheck, Plus, Search, Pencil, Trash2 } from "lucide-react";
import { cn } from "@/lib/utils";

function FieldError({ message }: { message?: string }) {
  if (!message) return null;
  return <p className="text-sm text-red-600 mt-1">{message}</p>;
}

const emptyForm = {
  name: "",
  email: "",
  phone_number: "",
  employee_type_id: "",
  join_date: null as Date | null,
};

type StaffMember = {
  id: string;
  name: string;
  email?: string;
  phone_number?: string;
  employee_type_id?: string;
  employee_type?: { id: string; name: string };
  join_date?: string | Date | null;
};

export function SalonStaff() {
  const { toast } = useToast();
  const [loading, setLoading] = useState(true);
  const [staff, setStaff] = useState<StaffMember[]>([]);
  const [designations, setDesignations] = useState<EmployeeDesignation[]>([]);
  const [typesLoading, setTypesLoading] = useState(false);
  const [search, setSearch] = useState("");
  const [dialogOpen, setDialogOpen] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<StaffMember | null>(null);
  const [editing, setEditing] = useState<StaffMember | null>(null);
  const [form, setForm] = useState(emptyForm);
  const [formErrors, setFormErrors] = useState<SalonStaffFormErrors>({});
  const saveAction = useAsyncAction();
  const deleteAction = useAsyncAction();

  const fetchStaff = async () => {
    setLoading(true);
    try {
      const res = await apiClient.get("/employee", { params: { page: 1, limit: 500 } });
      setStaff(res.data?.data ?? []);
    } catch {
      setStaff([]);
    } finally {
      setLoading(false);
    }
  };

  const fetchDesignations = async () => {
    setTypesLoading(true);
    try {
      const res = await apiClient.get("/employee/types");
      setDesignations(res.data?.data ?? []);
    } catch {
      setDesignations([]);
    } finally {
      setTypesLoading(false);
    }
  };

  useEffect(() => {
    fetchStaff();
    fetchDesignations();
  }, []);

  const filteredStaff = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return staff;
    return staff.filter(
      (s) =>
        s.name?.toLowerCase().includes(q) ||
        s.email?.toLowerCase().includes(q) ||
        s.phone_number?.toLowerCase().includes(q)
    );
  }, [staff, search]);

  const designationName = (s: StaffMember) =>
    s.employee_type?.name ||
    designations.find((d) => d.id === s.employee_type_id)?.name ||
    "—";

  const openCreate = () => {
    setEditing(null);
    setForm(emptyForm);
    setFormErrors({});
    setDialogOpen(true);
  };

  const openEdit = (s: StaffMember) => {
    setEditing(s);
    setForm({
      name: s.name ?? "",
      email: s.email ?? "",
      phone_number: s.phone_number ?? "",
      employee_type_id: s.employee_type_id ?? "",
      join_date: s.join_date ? new Date(s.join_date) : null,
    });
    setFormErrors({});
    setDialogOpen(true);
  };

  const save = async () => {
    const validation = validateSalonStaffForm(form);
    if (!validation.success) {
      setFormErrors(validation.errors);
      return;
    }
    setFormErrors({});
    const payload = buildSalonStaffApiPayload(validation.data);

    await saveAction.run(async () => {
      try {
        if (editing) {
          await apiClient.put(`/employee/${editing.id}`, payload);
          toast({ title: "Staff member updated" });
        } else {
          await apiClient.post("/employee", payload);
          toast({ title: "Staff member added" });
          setSearch("");
        }
        setDialogOpen(false);
        await fetchStaff();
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
    if (!deleteTarget) return;
    await deleteAction.run(async () => {
      try {
        await apiClient.delete(`/employee/${deleteTarget.id}`);
        toast({ title: "Staff member removed" });
        setDeleteTarget(null);
        await fetchStaff();
      } catch (e: any) {
        toast({
          title: e?.response?.data?.message || "Delete failed",
          variant: "destructive",
        });
        throw e;
      }
    });
  };

  const formatJoinDate = (d?: string | Date | null) => {
    if (!d) return "—";
    try {
      return new Date(d).toLocaleDateString(undefined, {
        month: "short",
        day: "numeric",
        year: "numeric",
      });
    } catch {
      return "—";
    }
  };

  return (
    <SalonPageLayout
      title="Staff"
      description="Manage stylists and team members for bookings and calendar"
      icon={<UserCheck className="h-6 w-6" />}
      actions={
        <Button className={salonBtnPrimary} onClick={openCreate}>
          <Plus className="mr-2 h-4 w-4" />
          Add Staff
        </Button>
      }
    >
      {loading && staff.length === 0 ? (
        <PageLoader message="Loading staff..." />
      ) : (
        <SalonSectionCard
          title="Team members"
          description="Stylists and staff on your calendar"
          className={cn(loading && "pointer-events-none opacity-60")}
        >
          <SalonFilterBar>
            <div className="relative min-w-[280px] flex-1 space-y-1.5">
              <Label htmlFor="salon-staff-search">Search</Label>
              <Search className="pointer-events-none absolute left-3 top-[2.15rem] h-4 w-4 text-slate-400" />
              <Input
                id="salon-staff-search"
                type="search"
                autoComplete="off"
                className="h-10 pl-9"
                placeholder="Name, email, or phone..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
            </div>
          </SalonFilterBar>
          {filteredStaff.length === 0 ? (
            <SalonEmptyState
              title={search.trim() ? "No matches" : "No staff yet"}
              description="Add team members to assign appointments."
              action={
                <Button className={salonBtnPrimary} onClick={openCreate}>
                  <Plus className="mr-2 h-4 w-4" />
                  Add staff
                </Button>
              }
            />
          ) : (
          <SalonTableWrap>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Name</TableHead>
                  <TableHead>Email</TableHead>
                  <TableHead>Phone</TableHead>
                  <TableHead>Role</TableHead>
                  <TableHead>Join date</TableHead>
                  <TableHead className="text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                  {filteredStaff.map((s) => (
                    <TableRow key={s.id}>
                      <TableCell className="font-medium">{s.name}</TableCell>
                      <TableCell>{s.email || "—"}</TableCell>
                      <TableCell>{s.phone_number || "—"}</TableCell>
                      <TableCell>{designationName(s)}</TableCell>
                      <TableCell>{formatJoinDate(s.join_date)}</TableCell>
                      <TableCell className="text-right space-x-1">
                        <Button variant="ghost" size="icon" onClick={() => openEdit(s)}>
                          <Pencil className="h-4 w-4" />
                        </Button>
                        <Button
                          variant="ghost"
                          size="icon"
                          className="text-red-600"
                          onClick={() => setDeleteTarget(s)}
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
        <DialogContent className="sm:max-w-lg max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>{editing ? "Edit staff member" : "New staff member"}</DialogTitle>
          </DialogHeader>
          <form
            autoComplete="off"
            onSubmit={(e) => {
              e.preventDefault();
              save();
            }}
            className="space-y-4 py-2"
          >
            <div className="space-y-2">
              <Label htmlFor="salon-staff-name">Full name *</Label>
              <Input
                id="salon-staff-name"
                name="salon_staff_name"
                autoComplete="name"
                value={form.name}
                onChange={(e) => {
                  setForm((f) => ({ ...f, name: e.target.value }));
                  if (formErrors.name) setFormErrors((p) => ({ ...p, name: undefined }));
                }}
                className={formErrors.name ? "border-red-500" : ""}
              />
              <FieldError message={formErrors.name} />
            </div>
            <div className="space-y-2">
              <Label htmlFor="salon-staff-email">Email *</Label>
              <Input
                id="salon-staff-email"
                name="salon_staff_email"
                type="email"
                autoComplete="email"
                value={form.email}
                onChange={(e) => {
                  setForm((f) => ({ ...f, email: e.target.value }));
                  if (formErrors.email) setFormErrors((p) => ({ ...p, email: undefined }));
                }}
                className={formErrors.email ? "border-red-500" : ""}
              />
              <FieldError message={formErrors.email} />
            </div>
            <div className="space-y-2">
              <Label htmlFor="salon-staff-phone">Phone</Label>
              <Input
                id="salon-staff-phone"
                name="salon_staff_phone"
                autoComplete="tel"
                value={form.phone_number}
                onChange={(e) => setForm((f) => ({ ...f, phone_number: e.target.value }))}
              />
            </div>
            <div className="space-y-2">
              <Label>Join date</Label>
              <DatePicker
                date={form.join_date ?? undefined}
                onDateChange={(d) => setForm((f) => ({ ...f, join_date: d ?? null }))}
                placeholder="Pick join date"
              />
            </div>
            <EmployeeDesignationField
              id="salon-staff-role"
              labelId="salon-staff-role-label"
              value={form.employee_type_id}
              onChange={(designationId) =>
                setForm((f) => ({ ...f, employee_type_id: designationId }))
              }
              designations={designations}
              onDesignationsUpdated={setDesignations}
              disabled={saveAction.loading}
              loading={typesLoading}
              compact
            />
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
                loadingText={editing ? "Saving..." : "Adding..."}
              >
                {editing ? "Save changes" : "Add staff"}
              </LoadingButton>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <Dialog open={Boolean(deleteTarget)} onOpenChange={(o) => !o && setDeleteTarget(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Remove staff member?</DialogTitle>
          </DialogHeader>
          <p className="text-sm text-gray-600">
            Remove <strong>{deleteTarget?.name}</strong>? Linked records may also be affected.
            This cannot be undone.
          </p>
          <DialogFooter>
            <Button variant="outline" onClick={() => setDeleteTarget(null)}>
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
