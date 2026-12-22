"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import { KeyRound, LogOut, Mail, Save, User } from "lucide-react";
import { RequireAuth } from "@/components/auth/RequireAuth";
import { CustomerNav } from "@/components/dashboard/CustomerNav";
import { AppShell } from "@/components/layout/AppShell";
import { AlertBox } from "@/components/ui/AlertBox";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { Input } from "@/components/ui/Input";
import { PageHeader } from "@/components/ui/PageHeader";
import { DashboardSkeleton } from "@/components/ui/Skeleton";
import { ErrorState } from "@/components/ui/StateViews";
import { useRoamWise } from "@/context/RoamWiseProvider";
import { describeError } from "@/lib/api";
import { formatDate, initials } from "@/lib/format";
import { customerService } from "@/lib/services";
import { useApi } from "@/lib/useApi";
import type { CustomerProfile } from "@/types/api";

function ProfileForm({ profile, onSaved }: { profile: CustomerProfile; onSaved: (p: CustomerProfile) => void }) {
  const { pushToast, refreshUser } = useRoamWise();
  const [fullName, setFullName] = useState(profile.full_name);
  const [email, setEmail] = useState(profile.email);
  const [errors, setErrors] = useState<{ fullName?: string; email?: string }>({});
  const [apiError, setApiError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    setApiError(null);
    const next: typeof errors = {};
    if (!fullName.trim() || fullName.trim().length > 100) next.fullName = "Enter 1–100 characters.";
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) next.email = "Enter a valid email address.";
    setErrors(next);
    if (Object.keys(next).length) return;

    const patch: { full_name?: string; email?: string } = {};
    if (fullName.trim() !== profile.full_name) patch.full_name = fullName.trim();
    if (email.trim().toLowerCase() !== profile.email) patch.email = email.trim();
    if (!Object.keys(patch).length) {
      pushToast({ variant: "info", title: "Nothing to update" });
      return;
    }
    setSaving(true);
    try {
      const updated = await customerService.updateProfile(patch);
      onSaved(updated);
      await refreshUser();
      pushToast({ variant: "success", title: "Profile updated" });
    } catch (err) {
      setApiError(describeError(err));
    } finally {
      setSaving(false);
    }
  };

  return (
    <form onSubmit={save} className="space-y-4" noValidate>
      {apiError && <AlertBox title="Profile not saved">{apiError}</AlertBox>}
      <Input
        id="profile-name"
        label="Full name"
        value={fullName}
        onChange={(e) => setFullName(e.target.value)}
        error={errors.fullName}
        leftIcon={<User className="h-4 w-4" />}
      />
      <Input
        id="profile-email"
        label="Email"
        type="email"
        value={email}
        onChange={(e) => setEmail(e.target.value)}
        error={errors.email}
        leftIcon={<Mail className="h-4 w-4" />}
      />
      <Button type="submit" variant="primary" loading={saving} leftIcon={<Save className="h-4 w-4" />}>
        Save changes
      </Button>
    </form>
  );
}

function PasswordForm() {
  const { pushToast, signOut } = useRoamWise();
  const router = useRouter();
  const [current, setCurrent] = useState("");
  const [next, setNext] = useState("");
  const [confirm, setConfirm] = useState("");
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [apiError, setApiError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setApiError(null);
    const found: Record<string, string> = {};
    if (!current) found.current = "Enter your current password.";
    if (next.length < 8 || next.length > 128) found.next = "Use 8–128 characters.";
    if (next !== confirm) found.confirm = "Passwords do not match.";
    setErrors(found);
    if (Object.keys(found).length) return;

    setSaving(true);
    try {
      await customerService.changePassword({ current_password: current, new_password: next });
      pushToast({
        variant: "success",
        title: "Password changed",
        description: "Please sign in again with your new password.",
      });
      // The backend revokes all refresh tokens, so end this session too.
      await signOut();
      router.push("/sign-in");
    } catch (err) {
      setApiError(describeError(err));
      setSaving(false);
    }
  };

  return (
    <form onSubmit={submit} className="space-y-4" noValidate>
      {apiError && <AlertBox title="Password not changed">{apiError}</AlertBox>}
      <Input
        id="pw-current"
        label="Current password"
        type="password"
        autoComplete="current-password"
        value={current}
        onChange={(e) => setCurrent(e.target.value)}
        error={errors.current}
      />
      <Input
        id="pw-new"
        label="New password"
        type="password"
        autoComplete="new-password"
        value={next}
        onChange={(e) => setNext(e.target.value)}
        error={errors.next}
      />
      <Input
        id="pw-confirm"
        label="Confirm new password"
        type="password"
        autoComplete="new-password"
        value={confirm}
        onChange={(e) => setConfirm(e.target.value)}
        error={errors.confirm}
      />
      <Button type="submit" variant="primary" loading={saving} leftIcon={<KeyRound className="h-4 w-4" />}>
        Change password
      </Button>
    </form>
  );
}

function Profile() {
  const { signOut } = useRoamWise();
  const router = useRouter();
  const profile = useApi("my-profile", () => customerService.profile());

  if (profile.loading) return <DashboardSkeleton />;
  if (profile.error || !profile.data) {
    return <ErrorState message={profile.error ?? "Could not load your profile."} onRetry={profile.reload} />;
  }
  const p = profile.data;

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="My Account"
        title="Profile"
        accent="& security."
        actions={
          <Button
            variant="outline"
            size="sm"
            leftIcon={<LogOut className="h-3.5 w-3.5" />}
            onClick={async () => {
              await signOut();
              router.push("/");
            }}
          >
            Sign out
          </Button>
        }
      />
      <CustomerNav />
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <Card className="h-fit space-y-3 text-center">
          <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl bg-accent/15 font-mono text-xl font-semibold text-accent">
            {initials(p.full_name)}
          </div>
          <div>
            <p className="font-semibold text-foreground">{p.full_name}</p>
            <p className="text-xs text-foreground-muted">{p.email}</p>
          </div>
          <p className="text-xs text-foreground-muted">Member since {formatDate(p.created_at)}</p>
        </Card>
        <div className="space-y-6 lg:col-span-2">
          <Card>
            <h2 className="mb-4 text-lg font-semibold text-foreground">Personal details</h2>
            <ProfileForm profile={p} onSaved={profile.setData} />
          </Card>
          <Card>
            <h2 className="mb-1 text-lg font-semibold text-foreground">Security</h2>
            <p className="mb-4 text-xs text-foreground-muted">
              Changing your password signs you out on every device.
            </p>
            <PasswordForm />
          </Card>
        </div>
      </div>
    </div>
  );
}

export default function ProfilePage() {
  return (
    <AppShell>
      <RequireAuth role="customer">
        <Profile />
      </RequireAuth>
    </AppShell>
  );
}
