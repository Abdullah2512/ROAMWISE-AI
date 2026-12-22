"use client";

import React, { Suspense, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { Select } from "@/components/ui/Input";
import { PageHeader } from "@/components/ui/PageHeader";
import { Pagination } from "@/components/ui/Pagination";
import { DashboardSkeleton } from "@/components/ui/Skeleton";
import { EmptyState, ErrorState } from "@/components/ui/StateViews";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { useRoamWise } from "@/context/RoamWiseProvider";
import { describeError } from "@/lib/api";
import { formatDate, formatDateTime, formatPKR, todayIso } from "@/lib/format";
import { adminService } from "@/lib/services";
import { useApi } from "@/lib/useApi";
import type { AdminBooking, BookingStatus } from "@/types/api";

const PAGE_SIZE = 20;

function BookingsTable() {
  const params = useSearchParams();
  const userId = Number(params.get("user_id")) || undefined;
  const { pushToast } = useRoamWise();
  const [status, setStatus] = useState<BookingStatus | "">("");
  const [page, setPage] = useState(1);
  const [busy, setBusy] = useState<string | null>(null);
  const [rowError, setRowError] = useState<{ id: number; message: string } | null>(null);
  const bookings = useApi(`admin-bookings-${status}-${userId}-${page}`, () =>
    adminService.bookings({ page, page_size: PAGE_SIZE, status: status || undefined, user_id: userId })
  );

  const act = async (b: AdminBooking, action: "confirm" | "cancel" | "complete") => {
    setBusy(`${action}-${b.id}`);
    setRowError(null);
    try {
      if (action === "confirm") await adminService.confirmBooking(b.id);
      if (action === "cancel") await adminService.cancelBooking(b.id);
      if (action === "complete") await adminService.completeBooking(b.id);
      pushToast({ variant: "success", title: `Booking ${b.booking_reference} ${action === "confirm" ? "confirmed" : action === "cancel" ? "cancelled" : "completed"}` });
      bookings.reload();
    } catch (err) {
      setRowError({ id: b.id, message: describeError(err) });
    } finally {
      setBusy(null);
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Admin"
        title="Bookings"
        description={
          userId
            ? "Bookings for one customer."
            : "Confirm, cancel or complete bookings. Paid bookings confirm automatically when payment is verified."
        }
        actions={
          userId ? (
            <Link href="/admin/bookings">
              <Button variant="outline" size="sm">Show all customers</Button>
            </Link>
          ) : undefined
        }
      />
      <div className="w-48">
        <Select
          id="admin-booking-status"
          label="Status"
          value={status}
          onChange={(e) => {
            setStatus(e.target.value as BookingStatus | "");
            setPage(1);
          }}
        >
          <option value="">All</option>
          <option value="pending">Pending</option>
          <option value="confirmed">Confirmed</option>
          <option value="completed">Completed</option>
          <option value="cancelled">Cancelled</option>
        </Select>
      </div>

      {bookings.loading ? (
        <DashboardSkeleton />
      ) : bookings.error ? (
        <ErrorState message={bookings.error} onRetry={bookings.reload} />
      ) : !bookings.data || bookings.data.items.length === 0 ? (
        <EmptyState title="No bookings found" description="Bookings appear here as customers reserve seats." />
      ) : (
        <Card padding="none" className="overflow-x-auto">
          <table className="w-full min-w-[900px] text-sm">
            <thead className="border-b border-border bg-surface-muted/60 text-left text-xs uppercase tracking-wider text-foreground-muted">
              <tr>
                <th className="px-4 py-3 font-semibold">Booking</th>
                <th className="px-4 py-3 font-semibold">Customer</th>
                <th className="px-4 py-3 font-semibold">Departure</th>
                <th className="px-4 py-3 font-semibold">Total</th>
                <th className="px-4 py-3 font-semibold">Status</th>
                <th className="px-4 py-3 font-semibold">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {bookings.data.items.map((b) => (
                <tr key={b.id} className="align-top">
                  <td className="px-4 py-3">
                    <p className="font-medium text-foreground">{b.tour_title}</p>
                    <p className="font-mono text-[11px] text-foreground-muted">{b.booking_reference}</p>
                    <p className="text-[11px] text-foreground-muted">Booked {formatDateTime(b.created_at)}</p>
                  </td>
                  <td className="px-4 py-3">
                    <p>{b.customer_name}</p>
                    <p className="text-xs text-foreground-muted">{b.customer_email}</p>
                  </td>
                  <td className="px-4 py-3 text-xs">
                    {formatDate(b.departure_date)}
                    <br />
                    {b.travelers} {b.travelers === 1 ? "traveler" : "travelers"}
                  </td>
                  <td className="px-4 py-3 font-mono">{formatPKR(b.total_amount)}</td>
                  <td className="px-4 py-3"><StatusBadge status={b.status} /></td>
                  <td className="px-4 py-3">
                    <div className="flex flex-wrap gap-1.5">
                      <Link href={`/admin/payments?booking_id=${b.id}`}>
                        <Button variant="ghost" size="sm">Payments</Button>
                      </Link>
                      {b.status === "pending" && (
                        <Button variant="outline" size="sm" loading={busy === `confirm-${b.id}`} onClick={() => act(b, "confirm")}>
                          Confirm
                        </Button>
                      )}
                      {b.status === "confirmed" && b.departure_date < todayIso() && (
                        <Button variant="outline" size="sm" loading={busy === `complete-${b.id}`} onClick={() => act(b, "complete")}>
                          Complete
                        </Button>
                      )}
                      {(b.status === "pending" || b.status === "confirmed") && (
                        <Button variant="danger" size="sm" loading={busy === `cancel-${b.id}`} onClick={() => act(b, "cancel")}>
                          Cancel
                        </Button>
                      )}
                    </div>
                    {rowError?.id === b.id && <p className="mt-1.5 max-w-xs text-xs text-coral">{rowError.message}</p>}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          <div className="px-4 pb-4">
            <Pagination page={page} pageSize={PAGE_SIZE} total={bookings.data.total} onChange={setPage} />
          </div>
        </Card>
      )}
    </div>
  );
}

export default function AdminBookingsPage() {
  return (
    <Suspense fallback={<DashboardSkeleton />}>
      <BookingsTable />
    </Suspense>
  );
}
