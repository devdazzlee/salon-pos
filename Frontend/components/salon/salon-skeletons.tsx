"use client";

import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";

export function SalonCalendarToolbarSkeleton() {
  return (
    <Card className="overflow-hidden rounded-xl border border-slate-200/90 shadow-sm">
      <CardHeader className="border-b border-slate-100 bg-slate-50/50 px-5 py-4">
        <Skeleton className="h-5 w-28" />
        <Skeleton className="mt-2 h-4 w-56" />
      </CardHeader>
      <CardContent className="flex flex-col gap-6 p-5 sm:flex-row sm:items-end lg:justify-between">
        <div className="w-full max-w-xs space-y-2">
          <Skeleton className="h-3 w-10" />
          <Skeleton className="h-10 w-full" />
          <Skeleton className="h-3 w-40" />
        </div>
        <div className="w-full space-y-2 sm:max-w-xs">
          <Skeleton className="h-3 w-8" />
          <Skeleton className="h-10 w-full" />
        </div>
      </CardContent>
    </Card>
  );
}

export function SalonCalendarStaffGridSkeleton({ count = 3 }: { count?: number }) {
  return (
    <div className="grid grid-cols-1 gap-4 lg:grid-cols-2 xl:grid-cols-3">
      {Array.from({ length: count }).map((_, i) => (
        <Card key={i} className="overflow-hidden rounded-xl border border-slate-200/90">
          <CardHeader className="border-b border-slate-100 px-4 py-3.5">
            <div className="flex justify-between gap-2">
              <Skeleton className="h-5 w-32" />
              <Skeleton className="h-5 w-16 rounded-full" />
            </div>
          </CardHeader>
          <CardContent className="space-y-2 p-4">
            <Skeleton className="h-[4.5rem] w-full rounded-lg" />
            <Skeleton className="h-[4.5rem] w-full rounded-lg" />
          </CardContent>
        </Card>
      ))}
    </div>
  );
}

export function SalonAppointmentsTableSkeleton({ rows = 5 }: { rows?: number }) {
  return (
    <Table className="salon-appointments-table w-full table-fixed">
      <TableHeader>
        <TableRow className="hover:bg-transparent">
          {["When", "Client", "Services", "Stylist", "Status", "Actions"].map((h) => (
            <TableHead key={h} className={h === "Stylist" ? "hidden md:table-cell" : undefined}>
              {h}
            </TableHead>
          ))}
        </TableRow>
      </TableHeader>
      <TableBody>
        {Array.from({ length: rows }).map((_, i) => (
          <TableRow key={i}>
            <TableCell>
              <Skeleton className="h-4 w-[7.5rem]" />
              <Skeleton className="mt-2 h-4 w-24" />
            </TableCell>
            <TableCell>
              <Skeleton className="h-4 w-24" />
            </TableCell>
            <TableCell>
              <Skeleton className="h-4 w-full max-w-[12rem]" />
            </TableCell>
            <TableCell className="hidden md:table-cell">
              <Skeleton className="h-4 w-20" />
            </TableCell>
            <TableCell>
              <Skeleton className="h-6 w-24 rounded-full" />
            </TableCell>
            <TableCell>
              <Skeleton className="ml-auto h-8 w-20" />
            </TableCell>
          </TableRow>
        ))}
      </TableBody>
    </Table>
  );
}
