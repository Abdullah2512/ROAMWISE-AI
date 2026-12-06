"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { AlertCircle, Eye, EyeOff, Lock, Mail, Sparkles } from "lucide-react";
import { AuthLayout } from "@/components/auth/AuthLayout";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { useRoamWise } from "@/context/RoamWiseProvider";
import { ApiError, authService } from "@/lib/api";

export default function SignInPage() {
  const router = useRouter();
  const { completeAuthSession, pushToast } = useRoamWise();

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [rememberMe, setRememberMe] = useState(true);
  const [showPassword, setShowPassword] = useState(false);

  const [loading, setLoading] = useState(false);
  const [fieldErrors, setFieldErrors] = useState<{
    email?: string;
    password?: string;
  }>({});
  const [apiError, setApiError] = useState<string | null>(null);
  const [canContinueLocal, setCanContinueLocal] = useState(false);

  const validate = () => {
    const errors: { email?: string; password?: string } = {};
    if (!email.trim() || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      errors.email = "Enter a valid email address.";
    }
    if (!password || password.length < 6) {
      errors.password = "Password must be at least 6 characters.";
    }
    setFieldErrors(errors);
    return Object.keys(errors).length === 0;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setApiError(null);
    setCanContinueLocal(false);
    if (!validate()) return;

    setLoading(true);
    try {
      const response = await authService.signIn({
        email: email.trim(),
        password,
        rememberMe,
      });
      completeAuthSession(
        response.user ?? { email: email.trim() },
        response.access_token
      );
      pushToast({
        variant: "success",
        title: "Welcome back",
        description: "Signed in to your RoamWise workspace.",
      });
      router.push("/dashboard");
    } catch (error) {
      if (error instanceof ApiError && (error.isNetworkError || error.isNotImplemented)) {
        setApiError(
          error.isNotImplemented
            ? "FastAPI /api/auth/login endpoint is not implemented yet on the backend."
            : "Cannot reach the FastAPI server right now. Check that it is running on port 8000."
        );
        setCanContinueLocal(true);
      } else {
        setApiError(
          error instanceof Error ? error.message : "Invalid email or password."
        );
      }
    } finally {
      setLoading(false);
    }
  };

  const handleDemoFill = () => {
    setEmail("amina.tariq@roamwise.pk");
    setPassword("roamwise-demo-2027");
    setFieldErrors({});
    setApiError(null);
  };

  const handleContinueDemoWorkspace = () => {
    completeAuthSession({
      email: email.trim() || "amina.tariq@roamwise.pk",
    });
    pushToast({
      variant: "info",
      title: "Opened Local Demo Workspace",
      description: "Exploring sample trips locally while FastAPI auth is offline.",
    });
    router.push("/dashboard");
  };

  return (
    <AuthLayout
      title="Welcome back"
      subtitle="Sign in to access your trips and route studio."
      footer={
        <span>
          New to RoamWise?{" "}
          <Link
            href="/sign-up"
            className="font-semibold text-accent hover:underline"
          >
            Create an account
          </Link>
        </span>
      }
    >
      <div className="flex items-center justify-between rounded-2xl border border-border bg-surface-muted/60 px-4 py-3 text-xs">
        <span className="text-foreground-muted">Want to test quickly?</span>
        <button
          type="button"
          onClick={handleDemoFill}
          className="inline-flex items-center gap-1.5 font-semibold text-accent hover:underline cursor-pointer"
        >
          <Sparkles className="h-3.5 w-3.5" />
          Fill demo credentials
        </button>
      </div>

      {apiError && (
        <div
          role="alert"
          className="rounded-2xl border border-coral/30 bg-coral/8 p-4 text-xs text-foreground"
        >
          <div className="flex items-start gap-2.5">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-coral" />
            <div className="space-y-2">
              <p className="font-semibold text-coral">Authentication Notice</p>
              <p className="leading-relaxed text-foreground-muted">{apiError}</p>
              {canContinueLocal && (
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={handleContinueDemoWorkspace}
                >
                  Continue in Local Sample Workspace
                </Button>
              )}
            </div>
          </div>
        </div>
      )}

      <form onSubmit={handleSubmit} className="space-y-4" noValidate>
        <Input
          id="signin-email"
          label="Email Address"
          type="email"
          autoComplete="email"
          placeholder="you@example.com"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          error={fieldErrors.email}
          leftIcon={<Mail className="h-4 w-4" />}
        />

        <Input
          id="signin-password"
          label="Password"
          type={showPassword ? "text" : "password"}
          autoComplete="current-password"
          placeholder="••••••••"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          error={fieldErrors.password}
          leftIcon={<Lock className="h-4 w-4" />}
          rightSlot={
            <button
              type="button"
              onClick={() => setShowPassword((prev) => !prev)}
              className="rounded-lg p-1.5 text-foreground-muted transition hover:text-foreground cursor-pointer"
              aria-label={showPassword ? "Hide password" : "Show password"}
            >
              {showPassword ? (
                <EyeOff className="h-4 w-4" />
              ) : (
                <Eye className="h-4 w-4" />
              )}
            </button>
          }
        />

        <div className="flex items-center justify-between pt-1">
          <label className="inline-flex items-center gap-2 text-xs text-foreground-muted cursor-pointer">
            <input
              type="checkbox"
              checked={rememberMe}
              onChange={(e) => setRememberMe(e.target.checked)}
              className="h-4 w-4 rounded border-border accent-accent"
            />
            Keep me signed in
          </label>
          <Link
            href="/forgot-password"
            className="text-xs font-semibold text-accent hover:underline"
          >
            Forgot password?
          </Link>
        </div>

        <Button
          type="submit"
          variant="primary"
          size="lg"
          loading={loading}
          className="w-full mt-2"
        >
          Sign In
        </Button>
      </form>
    </AuthLayout>
  );
}
