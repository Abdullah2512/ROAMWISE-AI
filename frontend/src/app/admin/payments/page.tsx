"use client";

import React, { Suspense, useState } from "react";
import { useSearchParams } from "next/navigation";
import { ExternalLink, FileText } from "lucide-react";
import { AlertBox } from "@/components/ui/AlertBox";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { Input, Select, Textarea } from "@/components/ui/Input";
import { Modal } from "@/components/ui/Modal";
import { PageHeader } from "@/components/ui/PageHeader";
import { Pagination } from "@/components/ui/Pagination";
import { DashboardSkeleton } from "@/components/ui/Skeleton";
import { EmptyState, ErrorState } from "@/components/ui/StateViews";
import { PAYMENT_METHOD_LABELS, StatusBadge } from "@/components/ui/StatusBadge";
import { useRoamWise } from "@/context/RoamWiseProvider";
import { describeError } from "@/lib/api";
import { formatDateTime, formatPKR } from "@/lib/format";
import { adminService } from "@/lib/services";
import { useApi } from "@/lib/useApi";
import type { AdminPayment, PaymentMethod, PaymentStatus } from "@/types/api";

const PAGE_SIZE = 20;

function ReviewPayment({ payment, onDone }: { payment: AdminPayment; onDone: () => void }) {
  const { pushToast } = useRoamWise();
  const [reference, setReference] = useState("");
  const [notes, setNotes] = useState("");
  const [refundReference, setRefundReference] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);

  const canVerify =
    payment.status === "pending" && (payment.payment_method === "bank_transfer" || payment.payment_method === "cash");
  const canRefund = payment.status === "paid" && !payment.refund_requested_at;

  const openProof = async () => {
    setBusy("proof");
    setError(null);
    try {
      const blob = await adminService.paymentProof(payment.id);
      const url = URL.createObjectURL(blob);
      window.open(url, "_blank", "noopener");
      setTimeout(() => URL.revokeObjectURL(url), 60_000);
    } catch (err) {
      setError(describeError(err));
    } finally {
      setBusy(null);
    }
  };

  const verify = async (approved: boolean) => {
    setError(null);
    if (!reference.trim()) return setError("Enter a verification reference (e.g. bank statement line or cash receipt number).");
    if (!approved && !notes.trim()) return setError("Add a note explaining the rejection.");
    setBusy(approved ? "approve" : "reject");
    try {
      const body = { approved, verification_reference: reference.trim(), notes: notes.trim() || undefined };
      if (payment.payment_method === "bank_transfer") await adminService.verifyBankTransfer(payment.id, body);
      else await adminService.verifyCash(payment.id, body);
      pushToast({ variant: "success", title: approved ? "Payment approved" : "Payment rejected" });
      onDone();
    } catch (err) {
      setError(describeError(err));
    } finally {
      setBusy(null);
    }
  };

  const refund = async () => {
    setError(null);
    const isSafepay = payment.payment_method === "safepay";
    if (!isSafepay && !refundReference.trim()) return setError("Enter the reference of the refund you sent.");
    setBusy("refund");
    try {
      const updated = await adminService.refund(payment.id, isSafepay ? undefined : refundReference.trim());
      pushToast({
        variant: "success",
        title: updated.status === "refunded" ? "Payment refunded" : "Refund requested",
        description: updated.status === "refunded" ? undefined : "Waiting for Safepay to confirm the refund.",
      });
      onDone();
    } catch (err) {
      setError(describeError(err));
    } finally {
      setBusy(null);
    }
  };

  const details: [string, React.ReactNode][] = [
    ["Customer", `${payment.customer_name} (${payment.customer_email})`],
    ["Booking", <span key="b" className="font-mono">{payment.booking_reference}</span>],
    ["Tour", payment.tour_title],
    ["Amount", <span key="a" className="font-mono">{formatPKR(payment.amount)}</span>],
    ["Method", PAYMENT_METHOD_LABELS[payment.payment_method]],
    ["Transaction ref.", <span key="t" className="font-mono break-all">{payment.transaction_reference ?? "—"}</span>],
    ["Status", <StatusBadge key="s" status={payment.status} />],
    ["Created", formatDateTime(payment.created_at)],
  ];
  if (payment.verification_reference) details.push(["Verification ref.", payment.verification_reference]);
  if (payment.verification_notes) details.push(["Notes", payment.verification_notes]);
  if (payment.refund_reference) details.push(["Refund ref.", payment.refund_reference]);
  if (payment.refund_requested_at && payment.status !== "refunded")
    details.push(["Refund", `Requested ${formatDateTime(payment.refund_requested_at)}, awaiting Safepay`]);

  return (
    <div className="space-y-5">
      <dl className="divide-y divide-border text-sm">
        {details.map(([label, value]) => (
          <div key={label} className="flex justify-between gap-4 py-2">
            <dt className="text-foreground-muted">{label}</dt>
            <dd className="text-right">{value}</dd>
          </div>
        ))}
      </dl>

      {payment.payment_method === "bank_transfer" && (
        <div className="flex flex-wrap gap-2">
          {payment.has_uploaded_proof && (
            <Button variant="outline" size="sm" loading={busy === "proof"} leftIcon={<FileText className="h-3.5 w-3.5" />} onClick={openProof}>
              View uploaded proof
            </Button>
          )}
          {payment.proof_url && (
            <a href={payment.proof_url} target="_blank" rel="noopener noreferrer">
              <Button variant="outline" size="sm" leftIcon={<ExternalLink className="h-3.5 w-3.5" />}>
                Open proof link
              </Button>
            </a>
          )}
        </div>
      )}

      {error && <AlertBox title="Action failed">{error}</AlertBox>}

      {canVerify && (
        <div className="space-y-3 rounded-2xl border border-border p-4">
          <p className="text-sm font-semibold text-foreground">Verify payment</p>
          <Input id="verify-ref" label="Verification reference" maxLength={100} value={reference} onChange={(e) => setReference(e.target.value)} />
          <Textarea id="verify-notes" label="Notes (required to reject)" maxLength={1000} value={notes} onChange={(e) => setNotes(e.target.value)} />
          <div className="flex justify-end gap-2">
            <Button variant="danger" loading={busy === "reject"} disabled={busy !== null} onClick={() => verify(false)}>
              Reject
            </Button>
            <Button variant="secondary" loading={busy === "approve"} disabled={busy !== null} onClick={() => verify(true)}>
              Approve
            </Button>
          </div>
        </div>
      )}

      {canRefund && (
        <div className="space-y-3 rounded-2xl border border-border p-4">
          <p className="text-sm font-semibold text-foreground">Refund</p>
          {payment.payment_method === "safepay" ? (
            <p className="text-xs text-foreground-muted">The refund is sent through Safepay and confirmed by Safepay.</p>
          ) : (
            <Input id="refund-ref" label="Refund reference" hint="The bank or cash reference for the money you returned." maxLength={100} value={refundReference} onChange={(e) => setRefundReference(e.target.value)} />
          )}
          <div className="flex justify-end">
            <Button variant="danger" loading={busy === "refund"} disabled={busy !== null} onClick={refund}>
              Refund {formatPKR(payment.amount)}
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}

function PaymentsTable() {
  const params = useSearchParams();
  const bookingId = Number(params.get("booking_id")) || undefined;
  const initialStatus = (params.get("status") ?? "") as PaymentStatus | "";
  const [status, setStatus] = useState<PaymentStatus | "">(initialStatus);
  const [method, setMethod] = useState<PaymentMethod | "">("");
  const [page, setPage] = useState(1);
  const [selected, setSelected] = useState<AdminPayment | null>(null);
  const payments = useApi(`admin-payments-${status}-${method}-${bookingId}-${page}`, () =>
    adminService.payments({
      page,
      page_size: PAGE_SIZE,
      status: status || undefined,
      payment_method: method || undefined,
      booking_id: bookingId,
    })
  );

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Admin"
        title="Payments"
        description="Verify bank transfers and cash, review Safepay payments and issue refunds."
      />
      <div className="flex flex-wrap gap-3">
        <div className="w-44">
          <Select id="admin-pay-status" label="Status" value={status} onChange={(e) => { setStatus(e.target.value as PaymentStatus | ""); setPage(1); }}>
            <option value="">All</option>
            <option value="pending">Pending</option>
            <option value="paid">Paid</option>
            <option value="failed">Failed</option>
            <option value="refunded">Refunded</option>
          </Select>
        </div>
        <div className="w-44">
          <Select id="admin-pay-method" label="Method" value={method} onChange={(e) => { setMethod(e.target.value as PaymentMethod | ""); setPage(1); }}>
            <option value="">All</option>
            <option value="safepay">Safepay</option>
            <option value="bank_transfer">Bank transfer</option>
            <option value="cash">Cash</option>
          </Select>
        </div>
        {bookingId && <p className="self-end pb-3 text-xs text-foreground-muted">Filtered to booking #{bookingId}</p>}
      </div>

      {payments.loading ? (
        <DashboardSkeleton />
      ) : payments.error ? (
        <ErrorState message={payments.error} onRetry={payments.reload} />
      ) : !payments.data || payments.data.items.length === 0 ? (
        <EmptyState title="No payments found" description="Payments appear here when customers pay for bookings." />
      ) : (
        <Card padding="none" className="overflow-x-auto">
          <table className="w-full min-w-[820px] text-sm">
            <thead className="border-b border-border bg-surface-muted/60 text-left text-xs uppercase tracking-wider text-foreground-muted">
              <tr>
                <th className="px-4 py-3 font-semibold">Customer</th>
                <th className="px-4 py-3 font-semibold">Booking</th>
                <th className="px-4 py-3 font-semibold">Method</th>
                <th className="px-4 py-3 font-semibold">Amount</th>
                <th className="px-4 py-3 font-semibold">Status</th>
                <th className="px-4 py-3 font-semibold">Created</th>
                <th className="px-4 py-3" />
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {payments.data.items.map((p) => (
                <tr key={p.id}>
                  <td className="px-4 py-3">
                    <p>{p.customer_name}</p>
                    <p className="text-xs text-foreground-muted">{p.customer_email}</p>
                  </td>
                  <td className="px-4 py-3">
                    <p className="text-xs">{p.tour_title}</p>
                    <p className="font-mono text-[11px] text-foreground-muted">{p.booking_reference}</p>
                  </td>
                  <td className="px-4 py-3 text-xs">{PAYMENT_METHOD_LABELS[p.payment_method]}</td>
                  <td className="px-4 py-3 font-mono">{formatPKR(p.amount)}</td>
                  <td className="px-4 py-3"><StatusBadge status={p.status} /></td>
                  <td className="px-4 py-3 text-xs text-foreground-muted">{formatDateTime(p.created_at)}</td>
                  <td className="px-4 py-3 text-right">
                    <Button variant={p.status === "pending" ? "secondary" : "outline"} size="sm" onClick={() => setSelected(p)}>
                      {p.status === "pending" && p.payment_method !== "safepay" ? "Verify" : "Review"}
                    </Button>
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

      <Modal open={selected !== null} onClose={() => setSelected(null)} title="Payment review" maxWidthClass="max-w-xl">
        {selected && (
          <ReviewPayment
            key={selected.id}
            payment={selected}
            onDone={() => {
              setSelected(null);
              payments.reload();
            }}
          />
        )}
      </Modal>
    </div>
  );
}

export default function AdminPaymentsPage() {
  return (
    <Suspense fallback={<DashboardSkeleton />}>
      <PaymentsTable />
    </Suspense>
  );
}
