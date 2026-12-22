"use client";

import React, { Suspense, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Eye, EyeOff, Lock, Mail, User } from "lucide-react";
import { AuthLayout } from "@/components/auth/AuthLayout";
import { AlertBox } from "@/components/ui/AlertBox";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { useRoamWise } from "@/context/RoamWiseProvider";
import { describeError } from "@/lib/api";
import { safeNextPath } from "@/lib/navigation";
import { authService } from "@/lib/services";

function getPasswordStrength(pw: string): { score: number; label: string; color: string } {
  let score = 0;
  if (pw.length >= 8) score++;
  if (/[A-Z]/.test(pw)) score++;
  if (/[0-9]/.test(pw)) score++;
  if (/[^A-Za-z0-9]/.test(pw)) score++;

  if (!pw) return { score: 0, label: "", color: "bg-border" };
  if (score <= 1) return { score: 1, label: "Weak", color: "bg-coral" };
  if (score === 2) return { score: 2, label: "Fair", color: "bg-amber" };
  if (score === 3) return { score: 3, label: "Good", color: "bg-accent" };
  return { score: 4, label: "Strong", color: "bg-emerald-500" };
}

function SignUpForm() {
  const router = useRouter();
  const next = safeNextPath(useSearchParams().get("next"));
  const { signIn, pushToast } = useRoamWise();

  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [acceptedTerms, setAcceptedTerms] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [apiError, setApiError] = useState<string | null>(null);

  const strength = useMemo(() => getPasswordStrength(password), [password]);

  const validate = () => {
    const nextErrors: Record<string, string> = {};
    if (fullName.trim().length < 2) nextErrors.fullName = "Enter your full name.";
    if (fullName.trim().length > 100) nextErrors.fullName = "Use 100 characters or fewer.";
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim()))
      nextErrors.email = "Enter a valid email address.";
    if (password.length < 8) nextErrors.password = "Use at least 8 characters.";
    if (password.length > 128) nextErrors.password = "Use 128 characters or fewer.";
    if (!acceptedTerms) nextErrors.terms = "Please accept the booking terms to continue.";
    setErrors(nextErrors);
    return Object.keys(nextErrors).length === 0;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setApiError(null);
    if (!validate()) return;
    setLoading(true);
    try {
      await authService.register({
        full_name: fullName.trim(),
        email: email.trim(),
        password,
      });
      await signIn(email.trim(), password);
      pushToast({
        variant: "success",
        title: "Account created",
        description: "You're signed in and ready to book.",
      });
      router.push(next ?? "/tours");
    } catch (error) {
      setApiError(describeError(error, "Could not create your account."));
      setLoading(false);
    }
  };

  return (
    <AuthLayout
      title="Create your account"
      subtitle="Book Pakistan tours, pay securely and save AI travel plans."
      footer={
        <span>
          Already have an account?{" "}
          <Link
            href={next ? `/sign-in?next=${encodeURIComponent(next)}` : "/sign-in"}
            className="font-semibold text-accent hover:underline"
          >
            Sign in
          </Link>
        </span>
      }
    >
      {apiError && <AlertBox title="Registration failed">{apiError}</AlertBox>}

      <form onSubmit={handleSubmit} className="space-y-4" noValidate>
        <Input
          id="signup-name"
          label="Full Name"
          type="text"
          autoComplete="name"
          placeholder="Your full name"
          value={fullName}
          onChange={(e) => setFullName(e.target.value)}
          error={errors.fullName}
          leftIcon={<User className="h-4 w-4" />}
        />

        <Input
          id="signup-email"
          label="Email Address"
          type="email"
          autoComplete="email"
          placeholder="you@example.com"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          error={errors.email}
          leftIcon={<Mail className="h-4 w-4" />}
        />

        <div>
          <Input
            id="signup-password"
            label="Password"
            type={showPassword ? "text" : "password"}
            autoComplete="new-password"
            placeholder="Minimum 8 characters"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            error={errors.password}
            leftIcon={<Lock className="h-4 w-4" />}
            rightSlot={
              <button
                type="button"
                onClick={() => setShowPassword((prev) => !prev)}
                className="rounded-lg p-1.5 text-foreground-muted transition hover:text-foreground cursor-pointer"
                aria-label={showPassword ? "Hide password" : "Show password"}
              >
                {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              </button>
            }
          />
          {password && (
            <div className="mt-2 flex items-center gap-2">
              <div className="flex flex-1 gap-1">
                {[1, 2, 3, 4].map((step) => (
                  <span
                    key={step}
                    className={`h-1.5 flex-1 rounded-full transition ${
                      step <= strength.score ? strength.color : "bg-surface-muted"
                    }`}
                  />
                ))}
              </div>
              <span className="font-mono text-[11px] text-foreground-muted">
                {strength.label}
              </span>
            </div>
          )}
        </div>

        <div>
          <label className="inline-flex items-start gap-2.5 text-xs text-foreground-muted cursor-pointer">
            <input
              type="checkbox"
              checked={acceptedTerms}
              onChange={(e) => setAcceptedTerms(e.target.checked)}
              className="mt-0.5 h-4 w-4 rounded border-border accent-accent"
            />
            <span>
              I agree that bookings are confirmed only after payment is
              verified, and that RoamWise stores my account and booking details
              to manage my trips.
            </span>
          </label>
          {errors.terms && <p className="mt-1 text-xs font-medium text-coral">{errors.terms}</p>}
        </div>

        <Button type="submit" variant="primary" size="lg" loading={loading} className="w-full">
          Create Account
        </Button>
      </form>
    </AuthLayout>
  );
}

export default function SignUpPage() {
  return (
    <Suspense>
      <SignUpForm />
    </Suspense>
  );
}
