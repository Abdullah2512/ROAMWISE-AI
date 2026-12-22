import React from "react";
import Link from "next/link";
import { KeyRound, LifeBuoy } from "lucide-react";
import { AuthLayout } from "@/components/auth/AuthLayout";
import { Button } from "@/components/ui/Button";

export const metadata = { title: "Account Help" };

export default function ForgotPasswordPage() {
  return (
    <AuthLayout
      title="Need help signing in?"
      subtitle="Self-service password reset by email is not available yet."
      footer={
        <span>
          Remembered it?{" "}
          <Link href="/sign-in" className="font-semibold text-accent hover:underline">
            Back to sign in
          </Link>
        </span>
      }
    >
      <div className="space-y-3">
        <div className="flex items-start gap-3 rounded-2xl border border-border bg-surface p-4">
          <KeyRound className="mt-0.5 h-5 w-5 shrink-0 text-accent" />
          <div className="text-sm">
            <p className="font-semibold text-foreground">Still signed in somewhere?</p>
            <p className="mt-1 text-foreground-muted">
              Open <span className="font-medium text-foreground">Profile → Security</span> to
              change your password with your current one.
            </p>
          </div>
        </div>
        <div className="flex items-start gap-3 rounded-2xl border border-border bg-surface p-4">
          <LifeBuoy className="mt-0.5 h-5 w-5 shrink-0 text-amber" />
          <div className="text-sm">
            <p className="font-semibold text-foreground">Locked out?</p>
            <p className="mt-1 text-foreground-muted">
              Contact RoamWise support from the email address on your account.
              An administrator will verify your identity before restoring access.
            </p>
          </div>
        </div>
      </div>
      <Link href="/sign-in" className="block">
        <Button variant="primary" size="lg" className="w-full">
          Back to Sign In
        </Button>
      </Link>
    </AuthLayout>
  );
}
