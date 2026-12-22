"use client";

import React from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { ArrowLeft, Compass, Printer } from "lucide-react";
import { RequireAuth } from "@/components/auth/RequireAuth";
import { AppShell } from "@/components/layout/AppShell";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { ItinerarySkeleton } from "@/components/ui/Skeleton";
import { ErrorState } from "@/components/ui/StateViews";
import { PAYMENT_METHOD_LABELS, StatusBadge } from "@/components/ui/StatusBadge";
import { formatDateTime, formatPKR } from "@/lib/format";
import { paymentService } from "@/lib/services";
import { useApi } from "@/lib/useApi";

function ReceiptView() {
  const { id } = useParams<{ id: string }>();
  const paymentId = Number(id);
  const receipt = useApi(Number.isInteger(paymentId) ? `receipt-${paymentId}` : null, () =>
    paymentService.receipt(paymentId)
  );

  if (receipt.loading) return <ItinerarySkeleton />;
  if (receipt.error || !receipt.data) {
    return (
      <ErrorState
        title="Receipt unavailable"
        message={receipt.error ?? "This receipt could not be loaded."}
        action={
          <Link href="/dashboard/payments">
            <Button variant="outline" size="sm">Payment history</Button>
          </Link>
        }
      />
    );
  }
  const r = receipt.data;
  const rows: [string, React.ReactNode][] = [
    ["Receipt number", <span key="n" className="font-mono">{r.receipt_number}</span>],
    ["Booking reference", <span key="b" className="font-mono">{r.booking_reference}</span>],
    ["Tour", r.tour_title],
    ["Payment method", PAYMENT_METHOD_LABELS[r.payment_method]],
    ["Transaction reference", <span key="t" className="font-mono break-all">{r.transaction_reference ?? "—"}</span>],
    ["Paid on", formatDateTime(r.paid_at)],
    ["Status", <StatusBadge key="s" status={r.status} />],
  ];

  return (
    <div className="mx-auto max-w-2xl space-y-5">
      <div className="no-print flex items-center justify-between">
        <Link
          href="/dashboard/payments"
          className="inline-flex items-center gap-2 text-xs font-semibold text-foreground-muted transition hover:text-foreground"
        >
          <ArrowLeft className="h-4 w-4" />
          Payment history
        </Link>
        <Button variant="outline" size="sm" leftIcon={<Printer className="h-3.5 w-3.5" />} onClick={() => window.print()}>
          Print / Save PDF
        </Button>
      </div>
      <Card padding="lg" className="space-y-6">
        <div className="flex items-start justify-between gap-4 border-b border-border pb-5">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-foreground text-white">
              <Compass className="h-4.5 w-4.5 text-amber" />
            </div>
            <div>
              <p className="text-base font-bold tracking-tight">
                RoamWise<span className="text-accent">.ai</span>
              </p>
              <p className="text-xs text-foreground-muted">Payment receipt</p>
            </div>
          </div>
          <div className="text-right">
            <p className="text-xs text-foreground-muted">Amount</p>
            <p className="font-mono text-2xl font-semibold">{formatPKR(r.amount)}</p>
            <p className="text-xs text-foreground-muted">{r.currency}</p>
          </div>
        </div>
        <dl className="divide-y divide-border text-sm">
          {rows.map(([label, value]) => (
            <div key={label} className="flex justify-between gap-6 py-2.5">
              <dt className="text-foreground-muted">{label}</dt>
              <dd className="text-right font-medium text-foreground">{value}</dd>
            </div>
          ))}
        </dl>
        <p className="text-[11px] text-foreground-muted">
          Issued {formatDateTime(r.issued_at)}.{" "}
          {r.status === "refunded" && "This payment has since been refunded."}
        </p>
      </Card>
    </div>
  );
}

export default function ReceiptPage() {
  return (
    <AppShell>
      <RequireAuth role="customer">
        <ReceiptView />
      </RequireAuth>
    </AppShell>
  );
}
