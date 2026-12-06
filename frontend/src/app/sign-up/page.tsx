"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { AlertCircle, Eye, EyeOff, Lock, Mail, User } from "lucide-react";
import { AuthLayout } from "@/components/auth/AuthLayout";
import { Button } from "@/components/ui/Button";
import { Input, Select } from "@/components/ui/Input";
import { useRoamWise } from "@/context/RoamWiseProvider";
import { ApiError, authService } from "@/lib/api";
import type { TravelPace } from "@/types/travel";

function getPasswordStrength(pw: string): {
  score: number;
  label: string;
  color: string;
} {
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

export default function SignUpPage() {
  const router = useRouter();
  const { completeAuthSession, updateSettings, pushToast } = useRoamWise();

  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [travelStyle, setTravelStyle] = useState<TravelPace>("balanced");
  const [acceptedTerms, setAcceptedTerms] = useState(false);
  const [showPassword, setShowPassword] = useState(false);

  const [loading, setLoading] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [apiError, setApiError] = useState<string | null>(null);
  const [canContinueLocal, setCanContinueLocal] = useState(false);

  const strength = useMemo(() => getPasswordStrength(password), [password]);

  const validate = () => {
    const next: Record<string, string> = {};
    if (fullName.trim().length < 2) {
      next.fullName = "Enter your full name.";
    }
    if (!email.trim() || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      next.email = "Enter a valid email address.";
    }
    if (password.length < 8) {
      next.password = "Use at least 8 characters.";
    }
    if (!acceptedTerms) {
      next.terms = "Please accept the workspace terms to continue.";
    }
    setErrors(next);
    return Object.keys(next).length === 0;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setApiError(null);
    setCanContinueLocal(false);
    if (!validate()) return;

    setLoading(true);
    try {
      const response = await authService.signUp({
        fullName: fullName.trim(),
        email: email.trim(),
        password,
        travelStyle,
      });
      completeAuthSession(
        response.user ?? {
          fullName: fullName.trim(),
          email: email.trim(),
        },
        response.access_token
      );
      updateSettings({ defaultPace: travelStyle });
      pushToast({
        variant: "success",
        title: "Account created",
        description: "Your travel preferences are ready.",
      });
      router.push("/dashboard");
    } catch (error) {
      if (error instanceof ApiError && (error.isNetworkError || error.isNotImplemented)) {
        setApiError(
          error.isNotImplemented
            ? "FastAPI /api/auth/register endpoint is not implemented yet on the backend."
            : "Unable to reach the FastAPI server right now."
        );
        setCanContinueLocal(true);
      } else {
        setApiError(
          error instanceof Error ? error.message : "Could not create account."
        );
      }
    } finally {
      setLoading(false);
    }
  };

  const handleCreateLocalProfile = () => {
    completeAuthSession({
      fullName: fullName.trim() || "Amina Tariq",
      email: email.trim() || "amina.tariq@roamwise.pk",
    });
    updateSettings({ defaultPace: travelStyle });
    pushToast({
      variant: "info",
      title: "Local workspace initialized",
      description: "Profile saved locally until FastAPI registration is wired.",
    });
    router.push("/dashboard");
  };

  return (
    <AuthLayout
      title="Create your account"
      subtitle="Save itineraries, travel preferences, and budgets."
      footer={
        <span>
          Already have an account?{" "}
          <Link
            href="/sign-in"
            className="font-semibold text-accent hover:underline"
          >
            Sign in
          </Link>
        </span>
      }
    >
      {apiError && (
        <div
          role="alert"
          className="rounded-2xl border border-coral/30 bg-coral/8 p-4 text-xs text-foreground"
        >
          <div className="flex items-start gap-2.5">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-coral" />
            <div className="space-y-2">
              <p className="font-semibold text-coral">Registration Notice</p>
              <p className="leading-relaxed text-foreground-muted">{apiError}</p>
              {canContinueLocal && (
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={handleCreateLocalProfile}
                >
                  Save Profile Locally & Enter Dashboard
                </Button>
              )}
            </div>
          </div>
        </div>
      )}

      <form onSubmit={handleSubmit} className="space-y-4" noValidate>
        <Input
          id="signup-name"
          label="Full Name"
          type="text"
          autoComplete="name"
          placeholder="Amina Tariq"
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
          placeholder="elena@example.com"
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
                {showPassword ? (
                  <EyeOff className="h-4 w-4" />
                ) : (
                  <Eye className="h-4 w-4" />
                )}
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

        <Select
          id="signup-style"
          label="Preferred Travel Pace"
          value={travelStyle}
          onChange={(e) => setTravelStyle(e.target.value as TravelPace)}
        >
          <option value="relaxed">Relaxed · Slow mornings & 2–3 stops/day</option>
          <option value="balanced">Balanced · Structured highlights & downtime</option>
          <option value="fast">Fast-Paced · Maximum sights & packed routes</option>
        </Select>

        <div>
          <label className="inline-flex items-start gap-2.5 text-xs text-foreground-muted cursor-pointer">
            <input
              type="checkbox"
              checked={acceptedTerms}
              onChange={(e) => setAcceptedTerms(e.target.checked)}
              className="mt-0.5 h-4 w-4 rounded border-border accent-accent"
            />
            <span>
              I agree to store my travel workspace preferences locally and sync
              with the configured RoamWise FastAPI service.
            </span>
          </label>
          {errors.terms && (
            <p className="mt-1 text-xs font-medium text-coral">{errors.terms}</p>
          )}
        </div>

        <Button
          type="submit"
          variant="primary"
          size="lg"
          loading={loading}
          className="w-full"
        >
          Create Account
        </Button>
      </form>
    </AuthLayout>
  );
}
