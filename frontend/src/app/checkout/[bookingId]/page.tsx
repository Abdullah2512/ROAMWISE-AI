"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import {
  ArrowLeft,
  Banknote,
  Building2,
  CheckCircle2,
  CreditCard,
  FileUp,
  ShieldCheck,
} from "lucide-react";
import { RequireAuth } from "@/components/auth/RequireAuth";
import { AppShell } from "@/components/layout/AppShell";
import { AlertBox } from "@/components/ui/AlertBox";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { Input } from "@/components/ui/Input";
import { ItinerarySkeleton } from "@/components/ui/Skeleton";
import { ErrorState } from "@/components/ui/StateViews";
import { PAYMENT_METHOD_LABELS, StatusBadge } from "@/components/ui/StatusBadge";
import { useRoamWise } from "@/context/RoamWiseProvider";
import { describeError } from "@/lib/api";
import { env } from "@/lib/env";
import { formatDate, formatPKR } from "@/lib/format";
import { customerService, paymentService } from "@/lib/services";
import { useApi } from "@/lib/useApi";
import type { PaymentMethod } from "@/types/api";

const MAX_PROOF_BYTES = 5 * 1024 * 1024;
const PROOF_TYPES = ["image/jpeg", "image/png", "image/webp", "application/pdf"];

const METHODS: { id: PaymentMethod; icon: React.ElementType; title: string; text: string }[] = [
  {
    id: "safepay",
    icon: CreditCard,
    title: "Pay online with Safepay",
    text: "Card or wallet on Safepay's secure checkout. Confirmed automatically once Safepay verifies it.",
  },
  {
    id: "bank_transfer",
    icon: Building2,
    title: "Bank transfer",
    text: "Transfer the total, then upload your receipt. Our team verifies it before confirming.",
  },
  {
    id: "cash",
    icon: Banknote,
    title: "Cash",
    text: "Pay in person. Your booking is confirmed when our team records the payment.",
  },
];

function Checkout() {
  const { bookingId } = useParams<{ bookingId: string }>();
  const id = Number(bookingId);
  const router = useRouter();
  const { pushToast } = useRoamWise();
  const booking = useApi(Number.isInteger(id) ? `checkout-${id}` : null, () =>
    customerService.booking(id)
  );

  const [method, setMethod] = useState<PaymentMethod>("safepay");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [reference, setReference] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const [fieldErrors, setFieldErrors] = useState<{ reference?: string; file?: string }>({});

  if (booking.loading) return <ItinerarySkeleton />;
  if (booking.error || !booking.data) {
    return (
      <ErrorState
        title="Booking unavailable"
        message={booking.error ?? "This booking could not be loaded."}
        onRetry={booking.reload}
      />
    );
  }

  const b = booking.data;
  const activePayment = b.payments.find((p) => p.status === "pending" || p.status === "paid");
  const bookingOpen = b.status === "pending" || b.status === "confirmed";
  // An unfinished Safepay checkout can be resumed (the backend reuses its tracker).
  const resumableSafepay =
    activePayment?.status === "pending" && activePayment.payment_method === "safepay";
  const payable = bookingOpen && (!activePayment || resumableSafepay);
  const methods = resumableSafepay ? METHODS.filter((m) => m.id === "safepay") : METHODS;

  const payWithSafepay = async () => {
    const checkout = await paymentService.safepayCheckout(b.id);
    window.sessionStorage.setItem("roamwise_safepay_payment", String(checkout.payment.id));
    window.location.assign(checkout.checkout_url);
  };

  const payByBankTransfer = async () => {
    const errors: { reference?: string; file?: string } = {};
    if (!reference.trim()) errors.reference = "Enter the transaction reference from your bank.";
    if (reference.trim().length > 100) errors.reference = "Use 100 characters or fewer.";
    if (!file) errors.file = "Attach your transfer receipt.";
    else if (!PROOF_TYPES.includes(file.type)) errors.file = "Upload a JPEG, PNG, WebP or PDF file.";
    else if (file.size > MAX_PROOF_BYTES) errors.file = "The file must be 5 MB or smaller.";
    setFieldErrors(errors);
    if (Object.keys(errors).length > 0 || !file) return false;

    const upload = await paymentService.uploadProof(b.id, file);
    await paymentService.bankTransfer(b.id, {
      transaction_reference: reference.trim(),
      proof_key: upload.proof_key,
    });
    return true;
  };

  const submit = async () => {
    setError(null);
    setSubmitting(true);
    try {
      if (method === "safepay") {
        await payWithSafepay();
        return; // the browser is leaving for Safepay
      }
      if (method === "bank_transfer") {
        if (!(await payByBankTransfer())) {
          setSubmitting(false);
          return;
        }
      } else {
        await paymentService.cash(b.id);
      }
      pushToast({
        variant: "success",
        title: "Payment submitted",
        description: "We'll confirm your booking once the payment is verified.",
      });
      router.push(`/dashboard/bookings/${b.id}`);
    } catch (err) {
      setError(describeError(err, "The payment could not be started."));
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-8">
      <Link
        href={`/dashboard/bookings/${b.id}`}
        className="inline-flex items-center gap-2 text-xs font-semibold text-foreground-muted transition hover:text-foreground"
      >
        <ArrowLeft className="h-4 w-4" />
        Booking details
      </Link>

      <div className="grid grid-cols-1 gap-8 lg:grid-cols-3">
        <div className="space-y-5 lg:col-span-2">
          <h1 className="text-2xl font-bold tracking-tight text-foreground sm:text-3xl">
            Checkout{" "}
            <span className="font-serif font-normal italic text-accent">secure your seats.</span>
          </h1>

          {!payable ? (
            <Card className="space-y-3">
              <div className="flex items-center gap-2.5">
                <CheckCircle2 className="h-5 w-5 text-accent" />
                <p className="font-semibold text-foreground">
                  {activePayment
                    ? `A ${PAYMENT_METHOD_LABELS[activePayment.payment_method].toLowerCase()} payment is ${activePayment.status}.`
                    : `This booking is ${b.status} and cannot be paid.`}
                </p>
              </div>
              <p className="text-sm text-foreground-muted">
                {activePayment?.status === "pending"
                  ? "No further payment is needed while it is being verified."
                  : "See the booking for full details."}
              </p>
              <Link href={`/dashboard/bookings/${b.id}`}>
                <Button variant="outline" size="sm">
                  View booking
                </Button>
              </Link>
            </Card>
          ) : (
            <>
              {resumableSafepay && (
                <p className="rounded-xl bg-amber/10 px-4 py-3 text-xs text-foreground">
                  You have an unfinished Safepay checkout for this booking. Resume it
                  below, or check its status from the booking page.
                </p>
              )}
              <div className="grid gap-3">
                {methods.map((m) => {
                  const Icon = m.icon;
                  const active = method === m.id;
                  return (
                    <button
                      key={m.id}
                      type="button"
                      onClick={() => {
                        setMethod(m.id);
                        setError(null);
                      }}
                      className={`flex items-start gap-4 rounded-2xl border p-4 text-left transition cursor-pointer ${
                        active
                          ? "border-accent bg-accent/5 ring-2 ring-accent/15"
                          : "border-border bg-surface hover:border-foreground/25"
                      }`}
                    >
                      <span
                        className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${
                          active ? "bg-accent text-white" : "bg-surface-muted text-accent"
                        }`}
                      >
                        <Icon className="h-5 w-5" />
                      </span>
                      <span>
                        <span className="block text-sm font-semibold text-foreground">{m.title}</span>
                        <span className="mt-0.5 block text-xs leading-relaxed text-foreground-muted">
                          {m.text}
                        </span>
                      </span>
                    </button>
                  );
                })}
              </div>

              {method === "bank_transfer" && (
                <Card className="space-y-4">
                  <div className="rounded-xl bg-surface-muted p-4 text-sm">
                    <p className="font-semibold text-foreground">Transfer {formatPKR(b.total_amount)}</p>
                    <p className="mt-1 whitespace-pre-line text-foreground-muted">
                      {env.bankTransferInstructions ||
                        "Bank account details are provided by RoamWise support on request."}
                    </p>
                    <p className="mt-2 text-xs text-foreground-muted">
                      Use booking reference <span className="font-mono">{b.booking_reference}</span> as
                      the transfer note.
                    </p>
                  </div>
                  <Input
                    id="bank-reference"
                    label="Bank transaction reference"
                    placeholder="e.g. FT2612345678"
                    maxLength={100}
                    value={reference}
                    onChange={(e) => setReference(e.target.value)}
                    error={fieldErrors.reference}
                  />
                  <div className="space-y-1.5">
                    <label
                      htmlFor="bank-proof"
                      className="block text-xs font-semibold uppercase tracking-wider text-foreground-muted"
                    >
                      Payment receipt
                    </label>
                    <label
                      htmlFor="bank-proof"
                      className={`flex cursor-pointer items-center gap-3 rounded-xl border border-dashed px-4 py-4 text-sm transition hover:border-accent ${
                        fieldErrors.file ? "border-coral" : "border-border"
                      }`}
                    >
                      <FileUp className="h-5 w-5 text-accent" />
                      <span className="text-foreground-muted">
                        {file ? file.name : "Choose a JPEG, PNG, WebP or PDF (max 5 MB)"}
                      </span>
                    </label>
                    <input
                      id="bank-proof"
                      type="file"
                      accept=".jpg,.jpeg,.png,.webp,.pdf,image/jpeg,image/png,image/webp,application/pdf"
                      className="sr-only"
                      onChange={(e) => setFile(e.target.files?.[0] ?? null)}
                    />
                    {fieldErrors.file && (
                      <p className="text-xs font-medium text-coral">{fieldErrors.file}</p>
                    )}
                  </div>
                </Card>
              )}

              {method === "cash" && (
                <Card className="text-sm text-foreground-muted">
                  <p className="whitespace-pre-line">
                    {env.cashPaymentInstructions ||
                      "Pay at the RoamWise office. Contact support to arrange a time."}
                  </p>
                  <p className="mt-2 text-xs">
                    Bring booking reference <span className="font-mono">{b.booking_reference}</span>.
                  </p>
                </Card>
              )}

              {error && <AlertBox title="Payment not started">{error}</AlertBox>}

              <Button variant="secondary" size="lg" loading={submitting} onClick={submit}>
                {method === "safepay"
                  ? `Pay ${formatPKR(b.total_amount)} with Safepay`
                  : method === "bank_transfer"
                    ? "Upload receipt & submit"
                    : "Choose cash payment"}
              </Button>
            </>
          )}
        </div>

        <Card className="h-fit space-y-4">
          <div className="flex items-center justify-between">
            <p className="text-xs font-semibold uppercase tracking-wider text-foreground-muted">
              Booking summary
            </p>
            <StatusBadge status={b.status} />
          </div>
          <div>
            <p className="font-semibold text-foreground">{b.tour.title}</p>
            <p className="text-xs text-foreground-muted">{b.tour.destination}</p>
          </div>
          <dl className="space-y-2 text-sm">
            <div className="flex justify-between">
              <dt className="text-foreground-muted">Reference</dt>
              <dd className="font-mono text-xs">{b.booking_reference}</dd>
            </div>
            <div className="flex justify-between">
              <dt className="text-foreground-muted">Departure</dt>
              <dd>{formatDate(b.departure_date)}</dd>
            </div>
            <div className="flex justify-between">
              <dt className="text-foreground-muted">Travelers</dt>
              <dd>{b.travelers}</dd>
            </div>
            <div className="flex justify-between border-t border-border pt-2">
              <dt className="font-semibold text-foreground">Total</dt>
              <dd className="font-mono font-semibold">{formatPKR(b.total_amount)}</dd>
            </div>
          </dl>
          <p className="flex items-start gap-2 text-[11px] leading-relaxed text-foreground-muted">
            <ShieldCheck className="mt-0.5 h-3.5 w-3.5 shrink-0 text-accent" />
            The amount is calculated by RoamWise from the tour price. Card details
            are entered on Safepay, never on this site.
          </p>
        </Card>
      </div>
    </div>
  );
}

export default function CheckoutPage() {
  return (
    <AppShell>
      <RequireAuth role="customer">
        <Checkout />
      </RequireAuth>
    </AppShell>
  );
}
