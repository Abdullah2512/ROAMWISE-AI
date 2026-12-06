"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { AlertCircle, CheckCircle2, Mail, RefreshCw } from "lucide-react";
import { AuthLayout } from "@/components/auth/AuthLayout";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { ApiError, authService } from "@/lib/api";

export default function ForgotPasswordPage() {
  const [email, setEmail] = useState("");
  const [fieldError, setFieldError] = useState<string | undefined>();
  const [apiError, setApiError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [cooldown, setCooldown] = useState(0);

  useEffect(() => {
    if (cooldown <= 0) return;
    const timer = setInterval(() => {
      setCooldown((prev) => Math.max(0, prev - 1));
    }, 1000);
    return () => clearInterval(timer);
  }, [cooldown]);

  const sendResetRequest = async () => {
    setApiError(null);
    if (!email.trim() || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      setFieldError("Enter a valid account email address.");
      return;
    }
    setFieldError(undefined);
    setLoading(true);
    try {
      await authService.requestPasswordReset(email.trim());
      setSubmitted(true);
      setCooldown(30);
    } catch (error) {
      if (error instanceof ApiError && (error.isNetworkError || error.isNotImplemented)) {
        setApiError(
          error.isNotImplemented
            ? "FastAPI /api/auth/forgot-password endpoint is not implemented yet on the backend."
            : "FastAPI backend is currently unreachable. Please start the backend to dispatch password reset emails."
        );
      } else {
        setApiError(
          error instanceof Error
            ? error.message
            : "Unable to send reset instructions."
        );
      }
    } finally {
      setLoading(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    await sendResetRequest();
  };

  return (
    <AuthLayout
      title="Reset your password"
      subtitle="Enter the email associated with your RoamWise account and we will send a recovery link."
      footer={
        <span>
          Remembered your password?{" "}
          <Link
            href="/sign-in"
            className="font-semibold text-accent hover:underline"
          >
            Back to Sign In
          </Link>
        </span>
      }
    >
      {submitted ? (
        <div className="space-y-5 rounded-3xl border border-accent/25 bg-accent/5 p-6">
          <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-accent/15 text-accent">
            <CheckCircle2 className="h-6 w-6" />
          </div>
          <div className="space-y-1.5">
            <h2 className="text-lg font-semibold text-foreground">
              Reset instructions dispatched
            </h2>
            <p className="text-sm leading-relaxed text-foreground-muted">
              If an account exists for{" "}
              <span className="font-semibold text-foreground">{email}</span>, a
              password reset link has been sent to that inbox.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-3 pt-1">
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={cooldown > 0 || loading}
              loading={loading}
              onClick={() => void sendResetRequest()}
              leftIcon={<RefreshCw className="h-3.5 w-3.5" />}
            >
              {cooldown > 0 ? `Resend in ${cooldown}s` : "Resend link"}
            </Button>
            <Link href="/sign-in">
              <Button variant="primary" size="sm">
                Return to Sign In
              </Button>
            </Link>
          </div>
        </div>
      ) : (
        <form onSubmit={handleSubmit} className="space-y-4" noValidate>
          {apiError && (
            <div
              role="alert"
              className="flex items-start gap-2.5 rounded-2xl border border-coral/30 bg-coral/8 p-4 text-xs text-foreground"
            >
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-coral" />
              <div className="space-y-1">
                <p className="font-semibold text-coral">Backend Required</p>
                <p className="leading-relaxed text-foreground-muted">{apiError}</p>
              </div>
            </div>
          )}

          <Input
            id="forgot-email"
            label="Account Email"
            type="email"
            autoComplete="email"
            placeholder="you@example.com"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            error={fieldError}
            leftIcon={<Mail className="h-4 w-4" />}
          />

          <Button
            type="submit"
            variant="primary"
            size="lg"
            loading={loading}
            className="w-full"
          >
            Send Reset Link
          </Button>
        </form>
      )}
    </AuthLayout>
  );
}
