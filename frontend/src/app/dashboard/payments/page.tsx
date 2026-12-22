"use client";

import React, { useState } from "react";
import Link from "next/link";
import { Receipt } from "lucide-react";
import { RequireAuth } from "@/components/auth/RequireAuth";
import { CustomerNav } from "@/components/dashboard/CustomerNav";
import { AppShell } from "@/components/layout/AppShell";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { Select } from "@/components/ui/Input";
import { PageHeader } from "@/components/ui/PageHeader";
import { Pagination } from "@/components/ui/Pagination";
import { DashboardSkeleton } from "@/components/ui/Skeleton";
import { EmptyState, ErrorState } from "@/components/ui/StateViews";
import { PAYMENT_METHOD_LABELS, StatusBadge } from "@/components/ui/StatusBadge";
import { formatDateTime, formatPKR } from "@/lib/format";
import { paymentService } from "@/lib/services";
import { useApi } from "@/lib/useApi";
import type { PaymentMethod, PaymentStatus } from "@/types/api";

const PAGE_SIZE = 15;

function Payments() {
  const [status, setStatus] = useState<PaymentStatus | "">("");
  const [method, setMethod] = useState<PaymentMethod | "">("");
  const [page, setPage] = useState(1);
  const payments = useApi(`my-payments-${status}-${method}-${page}`, () =>
    paymentService.mine({
      page,
      page_size: PAGE_SIZE,
      status: status || undefined,
      payment_method: method || undefined,
    })
  );

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="My Account"
        title="Payment history"
        description="Every payment you've started, with receipts for verified payments."
      />
      <CustomerNav />

      <div className="grid max-w-md grid-cols-2 gap-3">
        <Select
          id="pay-status"
          label="Status"
          value={status}
          onChange={(e) => {
            setStatus(e.target.value as PaymentStatus | "");
            setPage(1);
          }}
        >
          <option value="">All</option>
          <option value="pending">Pending</option>
          <option value="paid">Paid</option>
          <option value="failed">Failed</option>
          <option value="refunded">Refunded</option>
        </Select>
        <Select
          id="pay-method"
          label="Method"
          value={method}
          onChange={(e) => {
            setMethod(e.target.value as PaymentMethod | "");
            setPage(1);
          }}
        >
          <option value="">All</option>
          <option value="safepay">Safepay</option>
          <option value="bank_transfer">Bank transfer</option>
          <option value="cash">Cash</option>
        </Select>
      </div>

      {payments.loading ? (
        <DashboardSkeleton />
      ) : payments.error ? (
        <ErrorState message={payments.error} onRetry={payments.reload} />
      ) : !payments.data || payments.data.items.length === 0 ? (
        <EmptyState
          icon={<Receipt className="h-7 w-7" />}
          title="No payments found"
          description="Payments appear here once you pay for a booking."
        />
      ) : (
        <Card padding="none" className="overflow-x-auto">
          <table className="w-full min-w-[640px] text-sm">
            <thead className="border-b border-border bg-surface-muted/60 text-left text-xs uppercase tracking-wider text-foreground-muted">
              <tr>
                <th className="px-4 py-3 font-semibold">Tour</th>
                <th className="px-4 py-3 font-semibold">Method</th>
                <th className="px-4 py-3 font-semibold">Amount</th>
                <th className="px-4 py-3 font-semibold">Status</th>
                <th className="px-4 py-3 font-semibold">Date</th>
                <th className="px-4 py-3" />
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {payments.data.items.map((p) => (
                <tr key={p.id}>
                  <td className="px-4 py-3">
                    <Link
                      href={`/dashboard/bookings/${p.booking_id}`}
                      className="font-medium text-foreground hover:text-accent"
                    >
                      {p.tour_title}
                    </Link>
                    <p className="font-mono text-[11px] text-foreground-muted">{p.booking_reference}</p>
                  </td>
                  <td className="px-4 py-3 text-foreground-muted">
                    {PAYMENT_METHOD_LABELS[p.payment_method]}
                  </td>
                  <td className="px-4 py-3 font-mono">{formatPKR(p.amount)}</td>
                  <td className="px-4 py-3">
                    <StatusBadge status={p.status} />
                  </td>
                  <td className="px-4 py-3 text-xs text-foreground-muted">
                    {formatDateTime(p.paid_at ?? p.created_at)}
                  </td>
                  <td className="px-4 py-3 text-right">
                    {(p.status === "paid" || p.status === "refunded") && (
                      <Link href={`/dashboard/payments/${p.id}/receipt`}>
                        <Button variant="outline" size="sm">Receipt</Button>
                      </Link>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          <div className="px-4 pb-4">
            <Pagination page={page} pageSize={PAGE_SIZE} total={payments.data.total} onChange={setPage} />
          </div>
        </Card>
      )}
    </div>
  );
}

export default function PaymentsPage() {
  return (
    <AppShell>
      <RequireAuth role="customer">
        <Payments />
      </RequireAuth>
    </AppShell>
  );
}
