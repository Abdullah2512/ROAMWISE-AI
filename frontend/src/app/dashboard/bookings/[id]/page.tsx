"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { ArrowLeft, CalendarDays, MapPin, Receipt, Users, XCircle } from "lucide-react";
import { RequireAuth } from "@/components/auth/RequireAuth";
import { CustomerNav } from "@/components/dashboard/CustomerNav";
import { AppShell } from "@/components/layout/AppShell";
import { AlertBox } from "@/components/ui/AlertBox";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { DestinationArtwork } from "@/components/ui/DestinationArtwork";
import { Modal } from "@/components/ui/Modal";
import { ItinerarySkeleton } from "@/components/ui/Skeleton";
import { ErrorState } from "@/components/ui/StateViews";
import { PAYMENT_METHOD_LABELS, StatusBadge } from "@/components/ui/StatusBadge";
import { useRoamWise } from "@/context/RoamWiseProvider";
import { describeError } from "@/lib/api";
import { artworkSlugFor } from "@/lib/destinations";
import { formatDate, formatDateTime, formatPKR } from "@/lib/format";
import { bookingService, customerService, paymentService } from "@/lib/services";
import { useApi } from "@/lib/useApi";

function BookingDetail() {
  const { id } = useParams<{ id: string }>();
  const bookingId = Number(id);
  const { pushToast } = useRoamWise();
  const booking = useApi(Number.isInteger(bookingId) ? `booking-${bookingId}` : null, () =>
    customerService.booking(bookingId)
  );
  const [confirmCancel, setConfirmCancel] = useState(false);
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  if (booking.loading) return <ItinerarySkeleton />;
  if (booking.error || !booking.data) {
    return (
      <ErrorState
        title="Booking unavailable"
        message={booking.error ?? "This booking could not be loaded."}
        onRetry={booking.reload}
        action={
          <Link href="/dashboard">
            <Button variant="outline" size="sm">My bookings</Button>
          </Link>
        }
      />
    );
  }

  const b = booking.data;
  const open = b.status === "pending" || b.status === "confirmed";
  const activePayment = b.payments.find((p) => p.status === "pending" || p.status === "paid");
  const resumableSafepay =
    activePayment?.status === "pending" && activePayment.payment_method === "safepay";
  const canPay = open && (!activePayment || resumableSafepay);
  const canCancel = open && !activePayment;

  const cancelBooking = async () => {
    setBusy("cancel");
    setError(null);
    try {
      await bookingService.cancel(b.id);
      pushToast({ variant: "success", title: "Booking cancelled" });
      setConfirmCancel(false);
      booking.reload();
    } catch (err) {
      setError(describeError(err));
      setConfirmCancel(false);
    } finally {
      setBusy(null);
    }
  };

  const checkSafepay = async (paymentId: number) => {
    setBusy(`verify-${paymentId}`);
    setError(null);
    try {
      const result = await paymentService.verifySafepay(paymentId);
      pushToast({
        variant: result.verified ? "success" : "info",
        title: result.verified ? "Payment confirmed" : "Not confirmed by Safepay yet",
      });
      booking.reload();
    } catch (err) {
      setError(describeError(err));
    } finally {
      setBusy(null);
    }
  };

  const viewProof = async (paymentId: number) => {
    setBusy(`proof-${paymentId}`);
    try {
      const blob = await paymentService.proof(paymentId);
      const url = URL.createObjectURL(blob);
      window.open(url, "_blank", "noopener");
      setTimeout(() => URL.revokeObjectURL(url), 60_000);
    } catch (err) {
      setError(describeError(err));
    } finally {
      setBusy(null);
    }
  };

  return (
    <div className="space-y-6">
      <Link
        href="/dashboard"
        className="inline-flex items-center gap-2 text-xs font-semibold text-foreground-muted transition hover:text-foreground"
      >
        <ArrowLeft className="h-4 w-4" />
        My bookings
      </Link>
      <CustomerNav />

      <Card padding="none" className="overflow-hidden">
        <div className="relative h-44 sm:h-56">
          <DestinationArtwork
            slug={artworkSlugFor(b.tour.destination)}
            src={b.tour.image_urls[0]}
            alt={b.tour.title}
            className="h-full w-full"
          />
          <div className="absolute bottom-4 left-5 right-5 flex flex-wrap items-end justify-between gap-3 text-white">
            <div>
              <p className="font-mono text-[11px] text-white/80">{b.booking_reference}</p>
              <h1 className="text-2xl font-bold tracking-tight">{b.tour.title}</h1>
            </div>
            <StatusBadge status={b.status} />
          </div>
        </div>
        <div className="grid grid-cols-2 gap-4 p-5 text-sm sm:grid-cols-4">
          <div>
            <p className="text-xs text-foreground-muted">Departure</p>
            <p className="mt-0.5 inline-flex items-center gap-1.5 font-medium">
              <CalendarDays className="h-3.5 w-3.5 text-accent" />
              {formatDate(b.departure_date)}
            </p>
          </div>
          <div>
            <p className="text-xs text-foreground-muted">Travelers</p>
            <p className="mt-0.5 inline-flex items-center gap-1.5 font-medium">
              <Users className="h-3.5 w-3.5 text-accent" />
              {b.travelers}
            </p>
          </div>
          <div>
            <p className="text-xs text-foreground-muted">Destination</p>
            <p className="mt-0.5 inline-flex items-center gap-1.5 font-medium">
              <MapPin className="h-3.5 w-3.5 text-accent" />
              {b.tour.destination}
            </p>
          </div>
          <div>
            <p className="text-xs text-foreground-muted">Total</p>
            <p className="mt-0.5 font-mono font-semibold">{formatPKR(b.total_amount)}</p>
          </div>
        </div>
        <div className="flex flex-wrap gap-2 border-t border-border p-5">
          {canPay && (
            <Link href={`/checkout/${b.id}`}>
              <Button variant="secondary">
                {resumableSafepay ? "Resume Safepay checkout" : "Pay now"}
              </Button>
            </Link>
          )}
          <Link href={`/tours/${b.tour.id}`}>
            <Button variant="outline">View tour</Button>
          </Link>
          {canCancel && (
            <Button
              variant="danger"
              leftIcon={<XCircle className="h-4 w-4" />}
              onClick={() => setConfirmCancel(true)}
            >
              Cancel booking
            </Button>
          )}
        </div>
      </Card>

      {error && <AlertBox title="Action failed">{error}</AlertBox>}

      <Card>
        <h2 className="text-lg font-semibold text-foreground">Payments</h2>
        {b.payments.length === 0 ? (
          <p className="mt-2 text-sm text-foreground-muted">No payments yet.</p>
        ) : (
          <div className="mt-4 divide-y divide-border">
            {b.payments.map((p) => (
              <div key={p.id} className="flex flex-wrap items-center justify-between gap-3 py-3">
                <div>
                  <p className="text-sm font-medium text-foreground">
                    {PAYMENT_METHOD_LABELS[p.payment_method]} · {formatPKR(p.amount)}
                  </p>
                  <p className="text-xs text-foreground-muted">
                    Started {formatDateTime(p.created_at)}
                    {p.paid_at && ` · Paid ${formatDateTime(p.paid_at)}`}
                    {p.refunded_at && ` · Refunded ${formatDateTime(p.refunded_at)}`}
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <StatusBadge status={p.status} />
                  {p.payment_method === "safepay" && p.status === "pending" && (
                    <Button
                      variant="outline"
                      size="sm"
                      loading={busy === `verify-${p.id}`}
                      onClick={() => checkSafepay(p.id)}
                    >
                      Check status
                    </Button>
                  )}
                  {p.payment_method === "bank_transfer" && (
                    <Button
                      variant="ghost"
                      size="sm"
                      loading={busy === `proof-${p.id}`}
                      onClick={() => viewProof(p.id)}
                    >
                      View receipt upload
                    </Button>
                  )}
                  {(p.status === "paid" || p.status === "refunded") && (
                    <Link href={`/dashboard/payments/${p.id}/receipt`}>
                      <Button variant="outline" size="sm" leftIcon={<Receipt className="h-3.5 w-3.5" />}>
                        Receipt
                      </Button>
                    </Link>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </Card>

      <Modal
        open={confirmCancel}
        onClose={() => setConfirmCancel(false)}
        title="Cancel this booking?"
        description="Your seats will be released. This cannot be undone."
      >
        <div className="flex justify-end gap-2">
          <Button variant="ghost" onClick={() => setConfirmCancel(false)}>
            Keep booking
          </Button>
          <Button variant="danger" loading={busy === "cancel"} onClick={cancelBooking}>
            Cancel booking
          </Button>
        </div>
      </Modal>
    </div>
  );
}

export default function BookingDetailPage() {
  return (
    <AppShell>
      <RequireAuth role="customer">
        <BookingDetail />
      </RequireAuth>
    </AppShell>
  );
}
