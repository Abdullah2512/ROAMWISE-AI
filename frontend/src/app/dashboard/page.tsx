"use client";

import React, { useState } from "react";
import Link from "next/link";
import { ArrowRight, CalendarDays, Compass, Users } from "lucide-react";
import { RequireAuth } from "@/components/auth/RequireAuth";
import { CustomerNav } from "@/components/dashboard/CustomerNav";
import { AppShell } from "@/components/layout/AppShell";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { DestinationArtwork } from "@/components/ui/DestinationArtwork";
import { PageHeader } from "@/components/ui/PageHeader";
import { Pagination } from "@/components/ui/Pagination";
import { DashboardSkeleton } from "@/components/ui/Skeleton";
import { EmptyState, ErrorState } from "@/components/ui/StateViews";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { useRoamWise } from "@/context/RoamWiseProvider";
import { artworkSlugFor } from "@/lib/destinations";
import { formatDate, formatPKR } from "@/lib/format";
import { customerService } from "@/lib/services";
import { useApi } from "@/lib/useApi";
import type { BookingStatus } from "@/types/api";

const PAGE_SIZE = 10;
const FILTERS: { value: BookingStatus | ""; label: string }[] = [
  { value: "", label: "All" },
  { value: "pending", label: "Pending" },
  { value: "confirmed", label: "Confirmed" },
  { value: "completed", label: "Completed" },
  { value: "cancelled", label: "Cancelled" },
];

function Bookings() {
  const { user } = useRoamWise();
  const [status, setStatus] = useState<BookingStatus | "">("");
  const [page, setPage] = useState(1);
  const bookings = useApi(`my-bookings-${status}-${page}`, () =>
    customerService.bookings({ page, page_size: PAGE_SIZE, status: status || undefined })
  );

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="My Account"
        title={`Salaam, ${user?.full_name.split(" ")[0] ?? "traveler"}.`}
        accent="Your trips."
        description="Track bookings, pay outstanding balances and download receipts."
        actions={
          <Link href="/tours">
            <Button variant="secondary" size="sm" leftIcon={<Compass className="h-3.5 w-3.5" />}>
              Book a tour
            </Button>
          </Link>
        }
      />
      <CustomerNav />

      <div className="flex flex-wrap gap-2">
        {FILTERS.map((f) => (
          <button
            key={f.label}
            type="button"
            onClick={() => {
              setStatus(f.value);
              setPage(1);
            }}
            className={`rounded-full border px-3.5 py-1.5 text-xs font-medium transition cursor-pointer ${
              status === f.value
                ? "border-accent bg-accent/10 text-accent"
                : "border-border bg-surface text-foreground-muted hover:text-foreground"
            }`}
          >
            {f.label}
          </button>
        ))}
      </div>

      {bookings.loading ? (
        <DashboardSkeleton />
      ) : bookings.error ? (
        <ErrorState message={bookings.error} onRetry={bookings.reload} />
      ) : !bookings.data || bookings.data.items.length === 0 ? (
        <EmptyState
          title={status ? `No ${status} bookings` : "No bookings yet"}
          description="Browse our tours and reserve seats on an upcoming departure."
          secondaryAction={
            <Link href="/tours">
              <Button variant="primary">Browse tours</Button>
            </Link>
          }
        />
      ) : (
        <div className="space-y-4">
          {bookings.data.items.map((b) => {
            const pendingPayment = b.payments.find((p) => p.status === "pending");
            const paid = b.payments.some((p) => p.status === "paid");
            const needsPayment =
              (b.status === "pending" || b.status === "confirmed") && !pendingPayment && !paid;
            return (
              <Card key={b.id} padding="none" className="overflow-hidden">
                <div className="flex flex-col sm:flex-row">
                  <DestinationArtwork
                    slug={artworkSlugFor(b.tour.destination)}
                    src={b.tour.image_urls[0]}
                    alt={b.tour.title}
                    className="h-36 w-full sm:h-auto sm:w-48"
                  />
                  <div className="flex flex-1 flex-col justify-between gap-4 p-5">
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div>
                        <p className="font-mono text-[11px] text-foreground-muted">
                          {b.booking_reference}
                        </p>
                        <h3 className="text-base font-semibold text-foreground">{b.tour.title}</h3>
                        <div className="mt-1.5 flex flex-wrap gap-3 text-xs text-foreground-muted">
                          <span className="inline-flex items-center gap-1">
                            <CalendarDays className="h-3.5 w-3.5 text-accent" />
                            {formatDate(b.departure_date)}
                          </span>
                          <span className="inline-flex items-center gap-1">
                            <Users className="h-3.5 w-3.5 text-accent" />
                            {b.travelers} {b.travelers === 1 ? "traveler" : "travelers"}
                          </span>
                        </div>
                      </div>
                      <div className="text-right">
                        <StatusBadge status={b.status} />
                        <p className="mt-2 font-mono text-sm font-semibold">
                          {formatPKR(b.total_amount)}
                        </p>
                      </div>
                    </div>
                    <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border pt-3">
                      <span className="text-xs text-foreground-muted">
                        {paid
                          ? "Paid"
                          : pendingPayment
                            ? "Payment awaiting verification"
                            : needsPayment
                              ? "Payment due"
                              : "—"}
                      </span>
                      <div className="flex gap-2">
                        {needsPayment && (
                          <Link href={`/checkout/${b.id}`}>
                            <Button variant="secondary" size="sm">Pay now</Button>
                          </Link>
                        )}
                        <Link href={`/dashboard/bookings/${b.id}`}>
                          <Button
                            variant="outline"
                            size="sm"
                            rightIcon={<ArrowRight className="h-3.5 w-3.5" />}
                          >
                            Details
                          </Button>
                        </Link>
                      </div>
                    </div>
                  </div>
                </div>
              </Card>
            );
          })}
          <Pagination
            page={page}
            pageSize={PAGE_SIZE}
            total={bookings.data.total}
            onChange={setPage}
          />
        </div>
      )}
    </div>
  );
}

export default function DashboardPage() {
  return (
    <AppShell>
      <RequireAuth role="customer">
        <Bookings />
      </RequireAuth>
    </AppShell>
  );
}
