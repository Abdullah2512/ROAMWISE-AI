import React from "react";
import Link from "next/link";
import { XCircle } from "lucide-react";
import { AppShell } from "@/components/layout/AppShell";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";

export const metadata = { title: "Payment cancelled" };

export default function PaymentCancelPage() {
  return (
    <AppShell>
      <Card className="mx-auto max-w-xl space-y-4 py-10 text-center">
        <XCircle className="mx-auto h-12 w-12 text-coral" />
        <h1 className="text-2xl font-bold tracking-tight text-foreground">
          Checkout cancelled
        </h1>
        <p className="text-sm text-foreground-muted">
          You left Safepay before paying, so nothing was charged. Your booking is
          still pending — you can pay again or choose another method.
        </p>
        <Link href="/dashboard">
          <Button variant="secondary">Go to my bookings</Button>
        </Link>
      </Card>
    </AppShell>
  );
}
