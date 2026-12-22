"use client";

import React, { Suspense, useEffect, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { CheckCircle2, Clock, Loader2 } from "lucide-react";
import { RequireAuth } from "@/components/auth/RequireAuth";
import { AppShell } from "@/components/layout/AppShell";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { ErrorState } from "@/components/ui/StateViews";
import { describeError } from "@/lib/api";
import { formatPKR } from "@/lib/format";
import { paymentService } from "@/lib/services";
import type { Payment } from "@/types/api";

/**
 * Safepay sends the customer here after checkout. The page asks the backend
 * to check the payment with Safepay; it never assumes success from the URL.
 */
function SafepayReturn() {
  const params = useSearchParams();
  const [payment, setPayment] = useState<Payment | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [checking, setChecking] = useState(true);
  const [attempt, setAttempt] = useState(0);

  const paymentId = Number(
    params.get("order_id") ??
      (typeof window !== "undefined"
        ? window.sessionStorage.getItem("roamwise_safepay_payment")
        : null)
  );

  useEffect(() => {
    if (!Number.isInteger(paymentId) || paymentId < 1) {
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setError("We could not tell which payment this is. Check your bookings for its status.");
      setChecking(false);
      return;
    }
    let cancelled = false;
    setChecking(true);
    paymentService
      .verifySafepay(paymentId)
      .then((result) => {
        if (cancelled) return;
        setPayment(result.payment);
        setError(null);
      })
      .catch(async (err) => {
        if (cancelled) return;
        // Verification unavailable: still show the stored status.
        try {
          setPayment(await paymentService.get(paymentId));
          setError(describeError(err));
        } catch {
          setError(describeError(err));
        }
      })
      .finally(() => {
        if (!cancelled) setChecking(false);
      });
    return () => {
      cancelled = true;
    };
  }, [paymentId, attempt]);

  if (checking) {
    return (
      <Card className="flex flex-col items-center gap-3 py-14 text-center">
        <Loader2 className="h-8 w-8 animate-spin text-accent" />
        <p className="font-semibold text-foreground">Checking your payment with Safepay…</p>
      </Card>
    );
  }
  if (!payment) {
    return (
      <ErrorState
        title="Payment status unknown"
        message={error ?? "The payment could not be loaded."}
        onRetry={() => setAttempt((n) => n + 1)}
        action={
          <Link href="/dashboard">
            <Button variant="outline" size="sm">My bookings</Button>
          </Link>
        }
      />
    );
  }

  const paid = payment.status === "paid";
  return (
    <Card className="mx-auto max-w-xl space-y-4 py-10 text-center">
      {paid ? (
        <CheckCircle2 className="mx-auto h-12 w-12 text-accent" />
      ) : (
        <Clock className="mx-auto h-12 w-12 text-amber" />
      )}
      <h1 className="text-2xl font-bold tracking-tight text-foreground">
        {paid ? "Payment confirmed" : "Payment not confirmed yet"}
      </h1>
      <p className="text-sm text-foreground-muted">
        {paid
          ? `Safepay confirmed ${formatPKR(payment.amount)} for ${payment.tour_title}. Your booking is confirmed.`
          : payment.status === "failed"
            ? "Safepay reported that this payment failed. You can try again from your booking."
            : "Safepay hasn't confirmed this payment yet. It will update automatically once it does — you can also check again."}
      </p>
      {error && !paid && <p className="text-xs text-coral">{error}</p>}
      <div className="flex flex-wrap justify-center gap-3">
        {!paid && (
          <Button variant="outline" onClick={() => setAttempt((n) => n + 1)}>
            Check again
          </Button>
        )}
        <Link href={`/dashboard/bookings/${payment.booking_id}`}>
          <Button variant="secondary">View booking</Button>
        </Link>
      </div>
    </Card>
  );
}

export default function PaymentReturnPage() {
  return (
    <AppShell>
      <RequireAuth role="customer">
        <Suspense>
          <SafepayReturn />
        </Suspense>
      </RequireAuth>
    </AppShell>
  );
}
