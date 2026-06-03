"use client";

import { useEffect, useState } from "react";
import { Card, CardContent } from "@/components/ui/card";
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

  const totalAmount = sales.reduce(
    (s, sale) => s + Number(sale.amount) + Number(sale.tip_amount ?? 0),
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

  return (
    <SalonPageLayout
      title="Sales History"
      description="All recorded sales — client, service, and amount received"
      icon={<History className="h-6 w-6" />}
    >
      <Card className="mb-4 shadow-sm">
        <CardContent className="p-4 flex flex-wrap gap-4 items-end">
          <div className="space-y-1.5 flex-1 min-w-[200px]">
            <Label>Search client</Label>
            <div className="relative">
              <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400" />
              <Input
                className="pl-10 pr-10"
                placeholder="Name or phone"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
              {loading && (
                <div className="absolute right-3 top-1/2 -translate-y-1/2">
                  <LoadingSpinner size="sm" />
                </div>
              )}
            </div>
          </div>
          <div className="space-y-1.5">
            <Label>Single day</Label>
            <DatePicker
              className="w-44"
              date={filterDate ? parseISO(filterDate) : undefined}
              onDateChange={(d) => {
                setFilterDate(d ? format(d, "yyyy-MM-dd") : "");
                setFromDate("");
                setToDate("");
              }}
              placeholder="Pick day"
            />
          </div>
          <div className="space-y-1.5">
            <Label>From</Label>
            <DatePicker
              className="w-44"
              date={fromDate ? parseISO(fromDate) : undefined}
              disabled={!!filterDate}
              onDateChange={(d) => setFromDate(d ? format(d, "yyyy-MM-dd") : "")}
              placeholder="From"
            />
          </div>
          <div className="space-y-1.5">
            <Label>To</Label>
            <DatePicker
              className="w-44"
              date={toDate ? parseISO(toDate) : undefined}
              disabled={!!filterDate}
              onDateChange={(d) => setToDate(d ? format(d, "yyyy-MM-dd") : "")}
              placeholder="To"
            />
          </div>
        </CardContent>
      </Card>

      <div className="mb-4 flex items-center justify-between">
        <p className="text-sm text-gray-600">
          {sales.length} sale(s)
          {sales.length > 0 && (
            <span className="ml-2 font-semibold text-violet-700">
              Total: Rs {totalAmount.toLocaleString()}
            </span>
          )}
        </p>
      </div>

      {loading && sales.length === 0 ? (
        <PageLoader message="Loading sales..." />
      ) : (
        <Card className={cn("shadow-sm overflow-hidden", loading && "opacity-60")}>
          <div className="overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow className="bg-gray-50">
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
                {sales.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={7} className="text-center py-12 text-gray-500">
                      No sales found. Record a sale from the New Sale page.
                    </TableCell>
                  </TableRow>
                ) : (
                  sales.map((sale) => (
                    <TableRow key={sale.id}>
                      <TableCell className="text-sm whitespace-nowrap">
                        {formatDate(sale.sale_date)}
                      </TableCell>
                      <TableCell className="font-medium">
                        {sale.customer?.name ?? "—"}
                        {(sale.customer?.phone_number || sale.customer?.mobile_number) && (
                          <p className="text-xs text-gray-500 font-normal">
                            {sale.customer.phone_number || sale.customer.mobile_number}
                          </p>
                        )}
                      </TableCell>
                      <TableCell>{sale.service?.name ?? "—"}</TableCell>
                      <TableCell>{sale.employee?.name ?? "—"}</TableCell>
                      <TableCell className="font-medium">
                        Rs {Number(sale.amount).toLocaleString()}
                      </TableCell>
                      <TableCell>
                        {Number(sale.tip_amount) > 0
                          ? `Rs ${Number(sale.tip_amount).toLocaleString()}`
                          : "—"}
                      </TableCell>
                      <TableCell>
                        <Badge variant="secondary">
                          {PAYMENT_LABELS[sale.payment_method] ?? sale.payment_method}
                        </Badge>
                      </TableCell>
                    </TableRow>
                  ))
                )}
              </TableBody>
            </Table>
          </div>
        </Card>
      )}
    </SalonPageLayout>
  );
}
