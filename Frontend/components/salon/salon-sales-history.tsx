"use client";

import { useEffect, useState } from "react";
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
import { salonApi, unwrap } from "@/lib/salon-api";
import { SalonPageLayout } from "./salon-page-layout";
import {
  SalonEmptyState,
  SalonFilterBar,
  SalonSectionCard,
  SalonTableWrap,
} from "./salon-ui";
import { PageLoader } from "@/components/ui/page-loader";
import { LoadingSpinner } from "@/components/ui/loading-spinner";
import { History, Search } from "lucide-react";
import { cn } from "@/lib/utils";

const PAYMENT_LABELS: Record<string, string> = {
  CASH: "Cash",
  CARD: "Card",
  SPLIT: "Split",
};

export function SalonSalesHistory() {
  const [loading, setLoading] = useState(true);
  const [sales, setSales] = useState<any[]>([]);
  const [search, setSearch] = useState("");
  const [filterDate, setFilterDate] = useState("");
  const [fromDate, setFromDate] = useState("");
  const [toDate, setToDate] = useState("");

  const load = async () => {
    setLoading(true);
    try {
      const params: Record<string, string> = {};
      if (search.trim()) params.search = search.trim();
      if (filterDate) params.date = filterDate;
      else {
        if (fromDate) params.from = fromDate;
        if (toDate) params.to = toDate;
      }
      const res = await salonApi.listSales(
        Object.keys(params).length ? params : undefined
      );
      setSales(unwrap(res) ?? []);
    } catch {
      setSales([]);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    const t = setTimeout(load, search ? 300 : 0);
    return () => clearTimeout(t);
  }, [search, filterDate, fromDate, toDate]);

  type GroupedSale = {
    id: string;
    sale_date: string;
    customer: any;
    employee: any;
    payment_method: string;
    serviceLabel: string;
    lineCount: number;
    amount: number;
    tip_amount: number;
  };

  const groupedSales: GroupedSale[] = (() => {
    const map = new Map<string, any[]>();
    for (const sale of sales) {
      const key = sale.sale_group_id ?? sale.id;
      const list = map.get(key) ?? [];
      list.push(sale);
      map.set(key, list);
    }
    return Array.from(map.entries()).map(([key, rows]) => {
      const first = rows[0];
      const amount = rows.reduce((s, r) => s + Number(r.amount), 0);
      const tip = rows.reduce((s, r) => s + Number(r.tip_amount ?? 0), 0);
      return {
        id: key,
        sale_date: first.sale_date,
        customer: first.customer,
        employee: first.employee,
        payment_method: first.payment_method,
        serviceLabel: rows.map((r) => r.service?.name).filter(Boolean).join(", "),
        lineCount: rows.length,
        amount,
        tip_amount: tip,
      };
    });
  })();

  const totalAmount = groupedSales.reduce(
    (s, sale) => s + sale.amount + sale.tip_amount,
    0
  );

  const formatDate = (d: string) => {
    try {
      return new Date(d).toLocaleString(undefined, {
        dateStyle: "medium",
        timeStyle: "short",
      });
    } catch {
      return d;
    }
  };

  const clearDayFilter = () => setFilterDate("");
  const clearRangeFilters = () => {
    setFromDate("");
    setToDate("");
  };

  const summary =
    sales.length > 0 ? (
      <p className="shrink-0 text-sm text-slate-600">
        <span className="font-medium text-slate-900">{sales.length}</span> sale
        {sales.length === 1 ? "" : "s"}
        <span className="mx-2 text-slate-300">·</span>
        <span className="font-semibold text-violet-700">
          Rs {totalAmount.toLocaleString()}
        </span>
      </p>
    ) : null;

  return (
    <SalonPageLayout
      title="Sales History"
      description="All recorded sales: client, service, and amount received"
      icon={<History className="h-6 w-6" />}
    >
      {loading && sales.length === 0 ? (
        <PageLoader message="Loading sales..." />
      ) : (
        <SalonSectionCard
          title="All sales"
          description="Filter by client or date"
          className={cn(loading && sales.length > 0 && "pointer-events-none opacity-60")}
          actions={summary}
        >
          <SalonFilterBar className="!block !py-4">
            <div className="grid w-full grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
              <div className="space-y-1.5">
                <Label htmlFor="sales-client-search">Client</Label>
                <div className="relative">
                  <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                  <Input
                    id="sales-client-search"
                    type="search"
                    autoComplete="off"
                    className="h-10 w-full pl-9 pr-10"
                    placeholder="Name or phone"
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                  />
                  {loading ? (
                    <div className="absolute right-3 top-1/2 -translate-y-1/2">
                      <LoadingSpinner size="sm" />
                    </div>
                  ) : null}
                </div>
              </div>

              <div className="space-y-1.5">
                <Label>Single day</Label>
                <DatePicker
                  date={filterDate ? parseISO(filterDate) : undefined}
                  onDateChange={(d) => {
                    const next = d ? format(d, "yyyy-MM-dd") : "";
                    setFilterDate(next);
                    if (next) clearRangeFilters();
                  }}
                  placeholder="Pick day"
                />
              </div>

              <div className="space-y-1.5">
                <Label>From</Label>
                <DatePicker
                  date={fromDate ? parseISO(fromDate) : undefined}
                  disabled={!!filterDate}
                  onDateChange={(d) => {
                    setFromDate(d ? format(d, "yyyy-MM-dd") : "");
                    if (d) clearDayFilter();
                  }}
                  placeholder="Start date"
                />
              </div>

              <div className="space-y-1.5">
                <Label>To</Label>
                <DatePicker
                  date={toDate ? parseISO(toDate) : undefined}
                  disabled={!!filterDate}
                  onDateChange={(d) => {
                    setToDate(d ? format(d, "yyyy-MM-dd") : "");
                    if (d) clearDayFilter();
                  }}
                  placeholder="End date"
                />
              </div>
            </div>
          </SalonFilterBar>

          <div className="w-full">
            {groupedSales.length === 0 ? (
              <SalonEmptyState
                title="No sales found"
                description="Try adjusting filters or record a sale from New Sale."
              />
            ) : (
              <SalonTableWrap>
                <Table>
                  <TableHeader>
                    <TableRow className="bg-slate-50/80 hover:bg-slate-50/80">
                      <TableHead>Date</TableHead>
                      <TableHead>Client</TableHead>
                      <TableHead>Service</TableHead>
                      <TableHead>Staff</TableHead>
                      <TableHead>Amount</TableHead>
                      <TableHead>Tip</TableHead>
                      <TableHead>Payment</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {groupedSales.map((sale) => (
                      <TableRow key={sale.id}>
                        <TableCell className="whitespace-nowrap text-sm">
                          {formatDate(sale.sale_date)}
                        </TableCell>
                        <TableCell className="font-medium">
                          {sale.customer?.name ?? "-"}
                          {sale.customer?.phone_number || sale.customer?.mobile_number ? (
                            <p className="text-xs font-normal text-slate-500">
                              {sale.customer.phone_number || sale.customer.mobile_number}
                            </p>
                          ) : null}
                        </TableCell>
                        <TableCell>
                          <span>{sale.serviceLabel || "-"}</span>
                          {sale.lineCount > 1 ? (
                            <p className="text-xs text-violet-600">
                              {sale.lineCount} services
                            </p>
                          ) : null}
                        </TableCell>
                        <TableCell>{sale.employee?.name ?? "-"}</TableCell>
                        <TableCell className="font-medium">
                          Rs {sale.amount.toLocaleString()}
                        </TableCell>
                        <TableCell>
                          {sale.tip_amount > 0
                            ? `Rs ${sale.tip_amount.toLocaleString()}`
                            : "-"}
                        </TableCell>
                        <TableCell>
                          <Badge variant="secondary">
                            {PAYMENT_LABELS[sale.payment_method] ?? sale.payment_method}
                          </Badge>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </SalonTableWrap>
            )}
          </div>
        </SalonSectionCard>
      )}
    </SalonPageLayout>
  );
}
