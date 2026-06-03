"use client";

import { useEffect, useMemo, useState } from "react";
import { Calendar, Plus, Receipt, Search, Wallet } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { DatePicker } from "@/components/ui/date-picker";
import { LoadingButton } from "@/components/ui/loading-button";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { PageLoader } from "@/components/ui/page-loader";
import { useToast } from "@/hooks/use-toast";
import apiClient from "@/lib/apiClient";
import { SalonPageLayout } from "@/components/salon/salon-page-layout";
import {
  SalonStatCard,
  SalonSectionCard,
  SalonFilterBar,
  SalonTableWrap,
  SalonEmptyState,
  salonBtnPrimary,
} from "@/components/salon/salon-ui";

interface ExpenseRow {
  id: string;
  particular: string;
  amount: number | string;
  created_at: string;
}

interface ExpenseMeta {
  total: number;
  page: number;
  limit: number;
  totalPages: number;
}

const money = (n: number) =>
  `Rs ${Number(n || 0).toLocaleString(undefined, { maximumFractionDigits: 2 })}`;

export function Expenses() {
  const { toast } = useToast();
  const [isLoading, setIsLoading] = useState(true);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isAddDialogOpen, setIsAddDialogOpen] = useState(false);
  const [searchTerm, setSearchTerm] = useState("");
  const [dateFrom, setDateFrom] = useState("");
  const [dateTo, setDateTo] = useState("");
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(20);
  const [expenses, setExpenses] = useState<ExpenseRow[]>([]);
  const [meta, setMeta] = useState<ExpenseMeta>({
    total: 0,
    page: 1,
    limit: 20,
    totalPages: 1,
  });
  const [form, setForm] = useState({ particular: "", amount: "" });

  const fetchExpenses = async () => {
    setIsLoading(true);
    try {
      const params: Record<string, unknown> = { page, limit };
      if (searchTerm.trim()) params.search = searchTerm.trim();
      if (dateFrom) params.startDate = dateFrom;
      if (dateTo) params.endDate = dateTo;

      const res = await apiClient.get("/expenses", { params });
      const rows = Array.isArray(res.data?.data) ? res.data.data : [];
      setExpenses(rows);
      const m = res.data?.meta || {};
      setMeta({
        total: Number(m.total || rows.length || 0),
        page: Number(m.page || page),
        limit: Number(m.limit || limit),
        totalPages: Math.max(1, Number(m.totalPages || 1)),
      });
    } catch (error: any) {
      setExpenses([]);
      setMeta({ total: 0, page: 1, limit, totalPages: 1 });
      toast({
        variant: "destructive",
        title: "Failed to load expenses",
        description: error?.response?.data?.message || "Could not fetch expenses.",
      });
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    void fetchExpenses();
  }, [page, limit, searchTerm, dateFrom, dateTo]);

  const totals = useMemo(() => {
    const now = new Date();
    const startOfToday = new Date(now);
    startOfToday.setHours(0, 0, 0, 0);
    const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1);

    let todayTotal = 0;
    let monthTotal = 0;
    for (const e of expenses) {
      const amount = Number(e.amount || 0);
      const created = new Date(e.created_at);
      if (created >= startOfMonth) monthTotal += amount;
      if (created >= startOfToday) todayTotal += amount;
    }

    return { count: meta.total, todayTotal, monthTotal };
  }, [expenses, meta.total]);

  const submitNewExpense = async () => {
    const particular = form.particular.trim();
    const amount = Number(form.amount);

    if (!particular) {
      toast({ variant: "destructive", title: "Particular is required" });
      return;
    }
    if (!Number.isFinite(amount) || amount <= 0) {
      toast({ variant: "destructive", title: "Amount must be greater than 0" });
      return;
    }

    setIsSubmitting(true);
    try {
      await apiClient.post("/expenses", { particular, amount });
      toast({ title: "Expense added" });
      setForm({ particular: "", amount: "" });
      setIsAddDialogOpen(false);
      setPage(1);
      await fetchExpenses();
    } catch (error: any) {
      toast({
        variant: "destructive",
        title: "Failed to add expense",
        description: error?.response?.data?.message || "Could not save.",
      });
    } finally {
      setIsSubmitting(false);
    }
  };

  const addExpenseDialog = (
    <Dialog open={isAddDialogOpen} onOpenChange={setIsAddDialogOpen}>
      <DialogTrigger asChild>
        <Button className={salonBtnPrimary}>
          <Plus className="mr-2 h-4 w-4" />
          Add Expense
        </Button>
      </DialogTrigger>
      <DialogContent className="sm:max-w-md rounded-xl">
        <DialogHeader>
          <DialogTitle>Add expense</DialogTitle>
        </DialogHeader>
        <div className="space-y-4 py-2">
          <div className="space-y-2">
            <Label htmlFor="expense-particular">Particular *</Label>
            <Input
              id="expense-particular"
              placeholder="e.g. Supplies, rent, utilities"
              value={form.particular}
              onChange={(e) => setForm((p) => ({ ...p, particular: e.target.value }))}
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="expense-amount">Amount (Rs) *</Label>
            <Input
              id="expense-amount"
              type="number"
              min={0}
              step={1}
              placeholder="0"
              value={form.amount}
              onChange={(e) => setForm((p) => ({ ...p, amount: e.target.value }))}
            />
          </div>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={() => setIsAddDialogOpen(false)}>
            Cancel
          </Button>
          <LoadingButton
            className={salonBtnPrimary}
            onClick={submitNewExpense}
            loading={isSubmitting}
            loadingText="Saving..."
          >
            Save expense
          </LoadingButton>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );

  if (isLoading && expenses.length === 0) {
    return (
      <SalonPageLayout
        title="Expenses"
        description="Track salon operating costs"
        icon={<Wallet className="h-6 w-6" />}
        actions={addExpenseDialog}
      >
        <PageLoader message="Loading expenses..." />
      </SalonPageLayout>
    );
  }

  return (
    <SalonPageLayout
      title="Expenses"
      description="Track salon operating costs and daily spending"
      icon={<Wallet className="h-6 w-6" />}
      actions={addExpenseDialog}
    >
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <SalonStatCard
          label="Today"
          value={money(totals.todayTotal)}
          icon={<Calendar className="h-5 w-5" />}
          tone="amber"
        />
        <SalonStatCard
          label="This month"
          value={money(totals.monthTotal)}
          icon={<Receipt className="h-5 w-5" />}
          tone="violet"
        />
        <SalonStatCard
          label="Total entries"
          value={totals.count}
          icon={<Wallet className="h-5 w-5" />}
          tone="slate"
        />
      </div>

      <SalonSectionCard title="Expense records" description="Search and filter your expense history">
        <SalonFilterBar>
          <div className="min-w-[220px] flex-1 space-y-1.5">
            <Label htmlFor="expense-search">Search</Label>
            <div className="relative">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <Input
                id="expense-search"
                className="h-10 pl-9"
                placeholder="Search by particular..."
                value={searchTerm}
                onChange={(e) => {
                  setPage(1);
                  setSearchTerm(e.target.value);
                }}
              />
            </div>
          </div>
          <div className="w-full space-y-1.5 sm:w-[200px]">
            <Label>From</Label>
            <DatePicker
              value={dateFrom}
              onValueChange={(v) => {
                setPage(1);
                setDateFrom(v);
              }}
              placeholder="From date"
            />
          </div>
          <div className="w-full space-y-1.5 sm:w-[200px]">
            <Label>To</Label>
            <DatePicker
              value={dateTo}
              onValueChange={(v) => {
                setPage(1);
                setDateTo(v);
              }}
              placeholder="To date"
            />
          </div>
          {(dateFrom || dateTo) && (
            <Button
              type="button"
              variant="ghost"
              className="h-10 text-slate-600"
              onClick={() => {
                setPage(1);
                setDateFrom("");
                setDateTo("");
              }}
            >
              Clear dates
            </Button>
          )}
        </SalonFilterBar>

        {expenses.length === 0 ? (
          <SalonEmptyState
            title="No expenses found"
            description="Add your first expense or adjust filters."
            action={
              <Button className={salonBtnPrimary} onClick={() => setIsAddDialogOpen(true)}>
                <Plus className="mr-2 h-4 w-4" />
                Add expense
              </Button>
            }
          />
        ) : (
          <SalonTableWrap>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Particular</TableHead>
                  <TableHead>Date</TableHead>
                  <TableHead className="text-right">Amount</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {expenses.map((expense) => (
                  <TableRow key={expense.id}>
                    <TableCell className="font-medium text-slate-900">
                      {expense.particular}
                    </TableCell>
                    <TableCell className="text-slate-600">
                      {new Date(expense.created_at).toLocaleString()}
                    </TableCell>
                    <TableCell className="text-right font-semibold text-slate-900">
                      {money(Number(expense.amount))}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </SalonTableWrap>
        )}

        <div className="flex flex-col gap-3 border-t border-slate-100 px-6 py-4 sm:flex-row sm:items-center sm:justify-between">
          <p className="text-sm text-slate-500">
            Page {meta.page} of {meta.totalPages} · {meta.total} entries
          </p>
          <div className="flex flex-wrap items-center gap-2">
            <Select
              value={String(limit)}
              onValueChange={(value) => {
                setPage(1);
                setLimit(Number(value));
              }}
            >
              <SelectTrigger className="h-9 w-[120px]">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="10">10 / page</SelectItem>
                <SelectItem value="20">20 / page</SelectItem>
                <SelectItem value="50">50 / page</SelectItem>
              </SelectContent>
            </Select>
            <Button
              variant="outline"
              size="sm"
              disabled={page <= 1}
              onClick={() => setPage((p) => Math.max(1, p - 1))}
            >
              Previous
            </Button>
            <Button
              variant="outline"
              size="sm"
              disabled={page >= meta.totalPages}
              onClick={() => setPage((p) => Math.min(meta.totalPages, p + 1))}
            >
              Next
            </Button>
          </div>
        </div>
      </SalonSectionCard>
    </SalonPageLayout>
  );
}
