"use client";

import React, { useState } from "react";
import Link from "next/link";
import { CalendarCheck, Clock, Map, Users, Wallet } from "lucide-react";
import { DailyBarChart } from "@/components/admin/DailyBarChart";
import { Card } from "@/components/ui/Card";
import { Input } from "@/components/ui/Input";
import { PageHeader } from "@/components/ui/PageHeader";
import { DashboardSkeleton, Skeleton } from "@/components/ui/Skeleton";
import { ErrorState } from "@/components/ui/StateViews";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { addDaysToIsoDate, formatDate, formatPKR, todayIso, toNumber } from "@/lib/format";
import { adminService } from "@/lib/services";
import { useApi } from "@/lib/useApi";

function StatTile({
  icon: Icon,
  label,
  value,
  hint,
  href,
}: {
  icon: React.ElementType;
  label: string;
  value: string;
  hint?: string;
  href?: string;
}) {
  const body = (
    <Card padding="sm" hoverable={Boolean(href)} className="space-y-2">
      <div className="flex items-center justify-between">
        <p className="text-xs font-semibold uppercase tracking-wider text-foreground-muted">{label}</p>
        <Icon className="h-4 w-4 text-accent" />
      </div>
      <p className="font-mono text-2xl font-semibold text-foreground">{value}</p>
      {hint && <p className="text-xs text-foreground-muted">{hint}</p>}
    </Card>
  );
  return href ? <Link href={href}>{body}</Link> : body;
}

export default function AdminOverviewPage() {
  const [end, setEnd] = useState(todayIso());
  const [start, setStart] = useState(addDaysToIsoDate(todayIso(), -29));
  const [rangeError, setRangeError] = useState<string | null>(null);
  const [range, setRange] = useState({ start, end });

  const summary = useApi("admin-summary", () => adminService.summary());
  const stats = useApi(`admin-stats-${range.start}-${range.end}`, () =>
    adminService.statistics({ start_date: range.start, end_date: range.end })
  );

  const applyRange = (nextStart: string, nextEnd: string) => {
    setStart(nextStart);
    setEnd(nextEnd);
    if (!nextStart || !nextEnd || nextStart > nextEnd) {
      setRangeError("Start date must be on or before the end date.");
      return;
    }
    setRangeError(null);
    setRange({ start: nextStart, end: nextEnd });
  };

  return (
    <div className="space-y-6">
      <PageHeader eyebrow="Admin" title="Business overview" description="Live totals from bookings and verified payments. Revenue in PKR." />

      {summary.loading ? (
        <DashboardSkeleton />
      ) : summary.error || !summary.data ? (
        <ErrorState message={summary.error ?? "Could not load the summary."} onRetry={summary.reload} />
      ) : (
        <>
          <div className="grid grid-cols-2 gap-4 lg:grid-cols-5">
            <StatTile icon={Wallet} label="Net revenue" value={formatPKR(summary.data.net_revenue)} hint="Paid minus refunds" />
            <StatTile icon={CalendarCheck} label="Bookings" value={String(summary.data.total_bookings)} href="/admin/bookings" />
            <StatTile
              icon={Clock}
              label="Pending payments"
              value={String(summary.data.pending_payments)}
              hint="Awaiting verification"
              href="/admin/payments?status=pending"
            />
            <StatTile icon={Users} label="Customers" value={String(summary.data.total_customers)} href="/admin/customers" />
            <StatTile
              icon={Map}
              label="Tours"
              value={String(summary.data.total_tours)}
              hint={`${summary.data.total_destinations} destinations`}
              href="/admin/tours"
            />
          </div>

          <Card className="space-y-5">
            <div className="flex flex-wrap items-end justify-between gap-3">
              <h2 className="text-base font-semibold text-foreground">Daily activity</h2>
              <div className="flex flex-wrap items-end gap-2">
                <Input id="stats-start" label="From" type="date" value={start} max={end} onChange={(e) => applyRange(e.target.value, end)} />
                <Input id="stats-end" label="To" type="date" value={end} min={start} onChange={(e) => applyRange(start, e.target.value)} />
              </div>
            </div>
            {rangeError && <p className="text-xs font-medium text-coral">{rangeError}</p>}
            {stats.loading ? (
              <Skeleton className="h-64 w-full" />
            ) : stats.error || !stats.data ? (
              <ErrorState message={stats.error ?? "Could not load statistics."} onRetry={stats.reload} />
            ) : (
              <div className="grid grid-cols-1 gap-8 lg:grid-cols-2">
                <DailyBarChart
                  title="Bookings"
                  data={stats.data.daily.map((d) => ({ day: d.day, value: d.bookings }))}
                  format={(v) => `${v} ${v === 1 ? "booking" : "bookings"}`}
                />
                <DailyBarChart
                  title="Net revenue"
                  data={stats.data.daily.map((d) => ({ day: d.day, value: toNumber(d.net_revenue) }))}
                  format={formatPKR}
                />
              </div>
            )}
          </Card>

          <Card padding="none" className="overflow-x-auto">
            <div className="flex items-center justify-between p-5 pb-3">
              <h2 className="text-base font-semibold text-foreground">Recent bookings</h2>
              <Link href="/admin/bookings" className="text-xs font-semibold text-accent hover:underline">
                All bookings →
              </Link>
            </div>
            {summary.data.recent_bookings.length === 0 ? (
              <p className="px-5 pb-5 text-sm text-foreground-muted">No bookings yet.</p>
            ) : (
              <table className="w-full min-w-[640px] text-sm">
                <thead className="border-y border-border bg-surface-muted/60 text-left text-xs uppercase tracking-wider text-foreground-muted">
                  <tr>
                    <th className="px-5 py-2.5 font-semibold">Booking</th>
                    <th className="px-5 py-2.5 font-semibold">Customer</th>
                    <th className="px-5 py-2.5 font-semibold">Departure</th>
                    <th className="px-5 py-2.5 font-semibold">Total</th>
                    <th className="px-5 py-2.5 font-semibold">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {summary.data.recent_bookings.map((b) => (
                    <tr key={b.id}>
                      <td className="px-5 py-3">
                        <p className="font-medium text-foreground">{b.tour_title}</p>
                        <p className="font-mono text-[11px] text-foreground-muted">{b.booking_reference}</p>
                      </td>
                      <td className="px-5 py-3">
                        <p>{b.customer_name}</p>
                        <p className="text-xs text-foreground-muted">{b.customer_email}</p>
                      </td>
                      <td className="px-5 py-3 text-xs">{formatDate(b.departure_date)} · {b.travelers} pax</td>
                      <td className="px-5 py-3 font-mono">{formatPKR(b.total_amount)}</td>
                      <td className="px-5 py-3"><StatusBadge status={b.status} /></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </Card>
        </>
      )}
    </div>
  );
}
