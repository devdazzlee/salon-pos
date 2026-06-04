"use client";

import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { LoadingButton } from "@/components/ui/loading-button";
import { LoadingSpinner } from "@/components/ui/loading-spinner";
import { useAsyncAction } from "@/hooks/use-async-action";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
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
import { formatAppointmentServices } from "@/lib/appointment-display";
import {
  validateSalonClientForm,
  type SalonClientFormErrors,
} from "@/lib/validations/salon-client";
import { SalonPageLayout } from "./salon-page-layout";
import {
  SalonSectionCard,
  SalonFilterBar,
  SalonTableWrap,
  SalonEmptyState,
  salonBtnPrimary,
} from "./salon-ui";
import { PageLoader } from "@/components/ui/page-loader";
import { Users, Plus, Search, Pencil, Trash2, Eye } from "lucide-react";
import { cn } from "@/lib/utils";

function FieldError({ message }: { message?: string }) {
  if (!message) return null;
  return <p className="text-sm text-red-600 mt-1">{message}</p>;
}

export function SalonClients() {
  const { toast } = useToast();
  const [loading, setLoading] = useState(true);
  const [clients, setClients] = useState<any[]>([]);
  const [search, setSearch] = useState("");
  const [dialogOpen, setDialogOpen] = useState(false);
  const [viewClient, setViewClient] = useState<any>(null);
  const [deleteId, setDeleteId] = useState<string | null>(null);
  const [editing, setEditing] = useState<any>(null);
  const [form, setForm] = useState({
    name: "",
    phone_number: "",
    email: "",
    salon_notes: "",
  });
  const [formErrors, setFormErrors] = useState<SalonClientFormErrors>({});
  const saveAction = useAsyncAction();
  const deleteAction = useAsyncAction();
  const [viewingId, setViewingId] = useState<string | null>(null);

  const fetchClients = async (searchQuery?: string) => {
    const q = searchQuery !== undefined ? searchQuery : search;
    setLoading(true);
    try {
      const res = await salonApi.listClients({
        search: q || undefined,
        limit: 100,
      });
      setClients(unwrap(res) ?? []);
    } catch {
      setClients([]);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    const t = setTimeout(() => fetchClients(), search ? 300 : 0);
    return () => clearTimeout(t);
  }, [search]);

  const openCreate = () => {
    setEditing(null);
    setForm({ name: "", phone_number: "", email: "", salon_notes: "" });
    setFormErrors({});
    setDialogOpen(true);
  };

  const openEdit = (c: any) => {
    setEditing(c);
    setForm({
      name: c.name ?? "",
      phone_number: c.phone_number || c.mobile_number || "",
      email: c.email ?? "",
      salon_notes: c.salon_notes ?? "",
    });
    setFormErrors({});
    setDialogOpen(true);
  };

  const save = async () => {
    const validation = validateSalonClientForm(form);
    if (!validation.success) {
      setFormErrors(validation.errors);
      return;
    }
    setFormErrors({});
    const payload = validation.data;

    await saveAction.run(async () => {
      try {
        if (editing) {
          await salonApi.updateClient(editing.id, payload);
          toast({ title: "Client updated" });
          setDialogOpen(false);
          await fetchClients();
        } else {
          await salonApi.createClient(payload);
          toast({ title: "Client created" });
          setDialogOpen(false);
          setSearch("");
          await fetchClients("");
        }
      } catch (e: any) {
        toast({
          title: e?.response?.data?.message || "Save failed",
          variant: "destructive",
        });
        throw e;
      }
    });
  };

  const openView = async (id: string) => {
    setViewingId(id);
    try {
      const res = await salonApi.getClient(id);
      setViewClient(unwrap(res));
    } finally {
      setViewingId(null);
    }
  };

  const confirmDelete = async () => {
    if (!deleteId) return;
    await deleteAction.run(async () => {
      await salonApi.deleteClient(deleteId);
      toast({ title: "Client removed" });
      setDeleteId(null);
      await fetchClients();
    });
  };

  return (
    <SalonPageLayout
      title="Clients"
      description="Manage client profiles, notes, and service history"
      icon={<Users className="h-6 w-6" />}
      actions={
        <Button className={salonBtnPrimary} onClick={openCreate}>
          <Plus className="mr-2 h-4 w-4" />
          Add Client
        </Button>
      }
    >
      {loading && clients.length === 0 ? (
        <PageLoader message="Loading clients..." />
      ) : (
        <SalonSectionCard
          title="All clients"
          description="Search and manage your client database"
          className={cn(loading && "pointer-events-none opacity-60")}
        >
          <SalonFilterBar>
            <div className="relative min-w-[280px] flex-1 space-y-1.5">
              <Label htmlFor="salon-clients-search">Search</Label>
              <Search className="pointer-events-none absolute left-3 top-[2.15rem] h-4 w-4 text-slate-400" />
              <Input
                id="salon-clients-search"
                type="search"
                autoComplete="off"
                className="h-10 pl-9 pr-10"
                placeholder="Name, phone, or email..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
              {loading && (
                <div className="absolute right-3 top-[2.15rem]">
                  <LoadingSpinner size="sm" />
                </div>
              )}
            </div>
          </SalonFilterBar>
          {clients.length === 0 ? (
            <SalonEmptyState
              title="No clients yet"
              description="Add your first client to start booking and sales."
              action={
                <Button className={salonBtnPrimary} onClick={openCreate}>
                  <Plus className="mr-2 h-4 w-4" />
                  Add client
                </Button>
              }
            />
          ) : (
            <SalonTableWrap>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Name</TableHead>
                  <TableHead>Phone</TableHead>
                  <TableHead>Email</TableHead>
                  <TableHead>Notes</TableHead>
                  <TableHead className="text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                  {clients.map((c) => (
                    <TableRow key={c.id}>
                      <TableCell className="font-medium">{c.name ?? "-"}</TableCell>
                      <TableCell>{c.phone_number || c.mobile_number || "-"}</TableCell>
                      <TableCell>{c.email || "-"}</TableCell>
                      <TableCell className="max-w-[200px] truncate text-gray-500">
                        {c.salon_notes || "-"}
                      </TableCell>
                      <TableCell className="text-right space-x-1">
                        <Button
                          variant="ghost"
                          size="icon"
                          onClick={() => openView(c.id)}
                          disabled={viewingId === c.id}
                        >
                          {viewingId === c.id ? (
                            <LoadingSpinner size="sm" />
                          ) : (
                            <Eye className="h-4 w-4" />
                          )}
                        </Button>
                        <Button variant="ghost" size="icon" onClick={() => openEdit(c)}>
                          <Pencil className="h-4 w-4" />
                        </Button>
                        <Button
                          variant="ghost"
                          size="icon"
                          className="text-red-600"
                          onClick={() => setDeleteId(c.id)}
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
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>{editing ? "Edit client" : "New client"}</DialogTitle>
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
              <Label htmlFor="salon-client-name">Name *</Label>
              <Input
                id="salon-client-name"
                name="salon_client_name"
                autoComplete="name"
                value={form.name}
                onChange={(e) => {
                  setForm((f) => ({ ...f, name: e.target.value }));
                  if (formErrors.name) {
                    setFormErrors((prev) => ({ ...prev, name: undefined }));
                  }
                }}
                className={formErrors.name ? "border-red-500" : ""}
              />
              <FieldError message={formErrors.name} />
            </div>
            <div className="space-y-2">
              <Label htmlFor="salon-client-phone">Phone</Label>
              <Input
                id="salon-client-phone"
                name="salon_client_phone"
                autoComplete="tel"
                value={form.phone_number}
                onChange={(e) => setForm((f) => ({ ...f, phone_number: e.target.value }))}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="salon-client-email">Email</Label>
              <Input
                id="salon-client-email"
                name="salon_client_email"
                type="email"
                autoComplete="email"
                value={form.email}
                onChange={(e) => {
                  setForm((f) => ({ ...f, email: e.target.value }));
                  if (formErrors.email) {
                    setFormErrors((prev) => ({ ...prev, email: undefined }));
                  }
                }}
                className={formErrors.email ? "border-red-500" : ""}
              />
              <FieldError message={formErrors.email} />
            </div>
            <div className="space-y-2">
              <Label htmlFor="salon-client-notes">Salon notes</Label>
              <Textarea
                id="salon-client-notes"
                name="salon_client_notes"
                placeholder="Preferences, allergies..."
                value={form.salon_notes}
                onChange={(e) => setForm((f) => ({ ...f, salon_notes: e.target.value }))}
              />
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
                {editing ? "Save changes" : "Create client"}
              </LoadingButton>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <Dialog open={Boolean(viewClient)} onOpenChange={(o) => !o && setViewClient(null)}>
        <DialogContent className="sm:max-w-lg max-h-[85vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>{viewClient?.name}</DialogTitle>
          </DialogHeader>
          {viewClient && (
            <div className="space-y-4 text-sm">
              <p>
                <span className="text-gray-500">Phone:</span>{" "}
                {viewClient.phone_number || viewClient.mobile_number || "-"}
              </p>
              <p>
                <span className="text-gray-500">Email:</span> {viewClient.email || "-"}
              </p>
              {viewClient.salon_notes && (
                <p>
                  <span className="text-gray-500">Notes:</span> {viewClient.salon_notes}
                </p>
              )}
              <div>
                <h4 className="font-semibold mb-2">Service history</h4>
                {(viewClient.appointments ?? []).length === 0 ? (
                  <p className="text-gray-500">No completed visits.</p>
                ) : (
                  <ul className="space-y-2">
                    {viewClient.appointments.map((a: any) => (
                      <li key={a.id} className="rounded border p-2">
                        {new Date(a.appointment_date).toLocaleDateString()} · {formatAppointmentServices(a)} ·{" "}
                        {a.employee?.name} · Rs{" "}
                        {Number(a.total_paid ?? a.service?.price).toLocaleString()}
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>

      <Dialog open={Boolean(deleteId)} onOpenChange={(o) => !o && setDeleteId(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Remove client?</DialogTitle>
          </DialogHeader>
          <p className="text-sm text-gray-600">Client will be deactivated and hidden from lists.</p>
          <DialogFooter>
            <Button variant="outline" onClick={() => setDeleteId(null)}>Cancel</Button>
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
