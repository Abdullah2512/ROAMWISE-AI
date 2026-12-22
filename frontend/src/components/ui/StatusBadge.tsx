import React from "react";
import { Badge } from "@/components/ui/Badge";
import type { BookingStatus, PaymentMethod, PaymentStatus } from "@/types/api";

const TONES: Record<string, "neutral" | "accent" | "amber" | "coral" | "emerald" | "slate"> = {
  pending: "amber",
  confirmed: "accent",
  completed: "emerald",
  cancelled: "coral",
  paid: "emerald",
  failed: "coral",
  refunded: "slate",
  active: "emerald",
  inactive: "neutral",
};

export function StatusBadge({ status }: { status: BookingStatus | PaymentStatus | "active" | "inactive" }) {
  return (
    <Badge tone={TONES[status] ?? "neutral"} className="capitalize">
      {status}
    </Badge>
  );
}

export const PAYMENT_METHOD_LABELS: Record<PaymentMethod, string> = {
  safepay: "Safepay (card / wallet)",
  bank_transfer: "Bank transfer",
  cash: "Cash",
};
