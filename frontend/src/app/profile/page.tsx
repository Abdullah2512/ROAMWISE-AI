"use client";

import React, { useState } from "react";
import Link from "next/link";
import {
  Bell,
  Check,
  Compass,
  Download,
  Lock,
  LogOut,
  RefreshCw,
  RotateCcw,
  Server,
  Shield,
  Sliders,
  User,
} from "lucide-react";
import { AppShell } from "@/components/layout/AppShell";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { Input, Select, Textarea } from "@/components/ui/Input";
import { useRoamWise } from "@/context/RoamWiseProvider";
import { INTEREST_OPTIONS } from "@/data/sample-data";
import { ApiError, profileService } from "@/lib/api";
import { env } from "@/lib/env";
import type {
  CurrencyCode,
  TravelPace,
  UserProfile,
  UserSettings,
} from "@/types/travel";

type SettingsTab =
  | "profile"
  | "preferences"
  | "notifications"
  | "workspace"
  | "security";

const TABS: {
  id: SettingsTab;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}[] = [
  { id: "profile", label: "Account Profile", icon: User },
  { id: "preferences", label: "Travel Preferences", icon: Sliders },
  { id: "notifications", label: "Notifications", icon: Bell },
  { id: "workspace", label: "API & Workspace", icon: Server },
  { id: "security", label: "Security", icon: Shield },
];

function ProfileAccountForm({
  user,
  onSaveLocal,
  pushToast,
}: {
  user: UserProfile;
  onSaveLocal: (patch: Partial<UserProfile>) => void;
  pushToast: (toast: {
    variant: "success" | "info" | "error";
    title: string;
    description?: string;
  }) => void;
}) {
  const [fullName, setFullName] = useState(user.fullName);
  const [email, setEmail] = useState(user.email);
  const [homeCity, setHomeCity] = useState(user.homeCity);
  const [bio, setBio] = useState(user.bio);
  const [savingProfile, setSavingProfile] = useState(false);

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!fullName.trim() || !email.trim()) {
      pushToast({
        variant: "error",
        title: "Name and email are required",
      });
      return;
    }

    setSavingProfile(true);
    const patch = {
      fullName: fullName.trim(),
      email: email.trim(),
      homeCity: homeCity.trim(),
      bio: bio.trim(),
    };
    onSaveLocal(patch);

    try {
      await profileService.updateProfile(patch);
      pushToast({
        variant: "success",
        title: "Profile synced with FastAPI",
      });
    } catch {
      pushToast({
        variant: "success",
        title: "Profile saved locally",
        description: "Will sync once FastAPI /api/profile is active.",
      });
    } finally {
      setSavingProfile(false);
    }
  };

  return (
    <Card>
      <form onSubmit={handleSaveProfile} className="space-y-5">
        <div className="border-b border-border pb-4">
          <h2 className="text-lg font-semibold text-foreground">
            Account Profile
          </h2>
          <p className="text-xs text-foreground-muted">
            Manage your traveler identity and departure hub.
          </p>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <Input
            id="profile-name"
            label="Full Name"
            value={fullName}
            onChange={(e) => setFullName(e.target.value)}
          />
          <Input
            id="profile-email"
            label="Email Address"
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
          />
        </div>

        <Input
          id="profile-city"
          label="Home City & Airport"
          placeholder="e.g., San Francisco, CA (SFO)"
          value={homeCity}
          onChange={(e) => setHomeCity(e.target.value)}
        />

        <Textarea
          id="profile-bio"
          label="Traveler Bio"
          value={bio}
          onChange={(e) => setBio(e.target.value)}
        />

        <div className="flex justify-end border-t border-border pt-4">
          <Button type="submit" variant="primary" loading={savingProfile}>
            Save Profile
          </Button>
        </div>
      </form>
    </Card>
  );
}

function PreferencesForm({
  settings,
  onSaveLocal,
  pushToast,
}: {
  settings: UserSettings;
  onSaveLocal: (patch: Partial<UserSettings>) => void;
  pushToast: (toast: {
    variant: "success" | "info" | "error";
    title: string;
    description?: string;
  }) => void;
}) {
  const [currency, setCurrency] = useState<CurrencyCode>(
    settings.preferredCurrency
  );
  const [distanceUnit, setDistanceUnit] = useState<"km" | "mi">(
    settings.distanceUnit
  );
  const [defaultPace, setDefaultPace] = useState<TravelPace>(
    settings.defaultPace
  );
  const [defaultInterests, setDefaultInterests] = useState<string[]>(
    settings.defaultInterests
  );
  const [dietaryNotes, setDietaryNotes] = useState(settings.dietaryNotes);
  const [accessibilityNotes, setAccessibilityNotes] = useState(
    settings.accessibilityNotes
  );

  const toggleDefaultInterest = (item: string) => {
    setDefaultInterests((prev) =>
      prev.includes(item) ? prev.filter((i) => i !== item) : [...prev, item]
    );
  };

  const handleSavePreferences = async (e: React.FormEvent) => {
    e.preventDefault();
    const patch = {
      preferredCurrency: currency,
      distanceUnit,
      defaultPace,
      defaultInterests,
      dietaryNotes: dietaryNotes.trim(),
      accessibilityNotes: accessibilityNotes.trim(),
    };
    onSaveLocal(patch);
    try {
      await profileService.updateProfile({}, patch);
    } catch {
      // Local persistence already updated
    }
    pushToast({
      variant: "success",
      title: "Travel preferences updated",
      description: "New trips in the planner will inherit these defaults.",
    });
  };

  return (
    <Card>
      <form onSubmit={handleSavePreferences} className="space-y-6">
        <div className="border-b border-border pb-4">
          <h2 className="text-lg font-semibold text-foreground">
            Default Travel Preferences
          </h2>
          <p className="text-xs text-foreground-muted">
            Pre-fills your Trip Planner defaults for currency, pace, and route
            interests.
          </p>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          <Select
            id="pref-currency"
            label="Default Currency"
            value={currency}
            onChange={(e) => setCurrency(e.target.value as CurrencyCode)}
          >
            <option value="PKR">PKR (Rs)</option>
            <option value="USD">USD ($)</option>
            <option value="EUR">EUR (€)</option>
            <option value="GBP">GBP (£)</option>
            <option value="JPY">JPY (¥)</option>
          </Select>

          <Select
            id="pref-units"
            label="Distance Units"
            value={distanceUnit}
            onChange={(e) => setDistanceUnit(e.target.value as "km" | "mi")}
          >
            <option value="km">Kilometers (km)</option>
            <option value="mi">Miles (mi)</option>
          </Select>

          <Select
            id="pref-pace"
            label="Default Pace"
            value={defaultPace}
            onChange={(e) => setDefaultPace(e.target.value as TravelPace)}
          >
            <option value="relaxed">Relaxed</option>
            <option value="balanced">Balanced</option>
            <option value="fast">Fast-Paced</option>
          </Select>
        </div>

        <div className="space-y-2">
          <p className="text-xs font-semibold uppercase tracking-wider text-foreground-muted">
            Default Interests
          </p>
          <div className="flex flex-wrap gap-2">
            {INTEREST_OPTIONS.map((item) => {
              const active = defaultInterests.includes(item);
              return (
                <button
                  key={item}
                  type="button"
                  onClick={() => toggleDefaultInterest(item)}
                  className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-medium transition cursor-pointer ${
                    active
                      ? "border-accent bg-accent text-white"
                      : "border-border bg-background text-foreground-muted hover:text-foreground"
                  }`}
                >
                  {active && <Check className="h-3 w-3" />}
                  {item}
                </button>
              );
            })}
          </div>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <Textarea
            id="pref-dietary"
            label="Dietary Notes"
            value={dietaryNotes}
            onChange={(e) => setDietaryNotes(e.target.value)}
          />
          <Textarea
            id="pref-access"
            label="Mobility & Route Notes"
            value={accessibilityNotes}
            onChange={(e) => setAccessibilityNotes(e.target.value)}
          />
        </div>

        <div className="flex justify-end border-t border-border pt-4">
          <Button type="submit" variant="primary">
            Save Preferences
          </Button>
        </div>
      </form>
    </Card>
  );
}

export default function ProfileSettingsPage() {
  const {
    user,
    settings,
    trips,
    isAuthenticated,
    backendStatus,
    backendMessage,
    recheckBackend,
    updateProfile,
    updateSettings,
    resetSampleData,
    signOut,
    pushToast,
  } = useRoamWise();

  const [activeTab, setActiveTab] = useState<SettingsTab>("profile");

  // Password form state
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [passwordError, setPasswordError] = useState("");
  const [savingPassword, setSavingPassword] = useState(false);

  const toggleNotification = (key: keyof typeof settings.notifications) => {
    updateSettings({
      notifications: {
        ...settings.notifications,
        [key]: !settings.notifications[key],
      },
    });
    pushToast({
      variant: "info",
      title: "Notification preference updated",
    });
  };

  const handleExportWorkspace = () => {
    const payload = {
      exportedAt: new Date().toISOString(),
      profile: user,
      settings,
      trips,
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], {
      type: "application/json",
    });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = "roamwise-workspace-backup.json";
    link.click();
    URL.revokeObjectURL(url);
    pushToast({
      variant: "success",
      title: "Workspace exported",
    });
  };

  const handlePasswordChange = async (e: React.FormEvent) => {
    e.preventDefault();
    setPasswordError("");
    if (!currentPassword || newPassword.length < 8) {
      setPasswordError("New password must be at least 8 characters.");
      return;
    }
    if (newPassword !== confirmPassword) {
      setPasswordError("New passwords do not match.");
      return;
    }
    setSavingPassword(true);
    try {
      await profileService.changePassword(currentPassword, newPassword);
      setCurrentPassword("");
      setNewPassword("");
      setConfirmPassword("");
      pushToast({
        variant: "success",
        title: "Password updated",
      });
    } catch (error) {
      if (
        error instanceof ApiError &&
        (error.isNetworkError || error.isNotImplemented)
      ) {
        setPasswordError(
          "FastAPI /api/profile/password endpoint is not implemented yet or unreachable."
        );
      } else {
        setPasswordError(
          error instanceof Error ? error.message : "Could not update password."
        );
      }
    } finally {
      setSavingPassword(false);
    }
  };

  return (
    <AppShell>
      <div className="space-y-8">
        {/* Header */}
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
          <div className="flex items-center gap-4">
            <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-foreground font-mono text-xl font-bold text-amber shadow-sm">
              {user.avatarInitials}
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h1 className="text-2xl font-bold tracking-tight text-foreground sm:text-3xl">
                  {user.fullName}
                </h1>
                <Badge tone={isAuthenticated ? "accent" : "neutral"}>
                  {isAuthenticated ? "Active Session" : "Guest Mode"}
                </Badge>
              </div>
              <p className="text-sm text-foreground-muted">
                {user.email} · Member since {user.memberSince}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2.5">
            {isAuthenticated ? (
              <Button
                variant="outline"
                size="sm"
                onClick={signOut}
                leftIcon={<LogOut className="h-4 w-4" />}
              >
                Sign Out
              </Button>
            ) : (
              <Link href="/sign-in">
                <Button variant="primary" size="sm">
                  Sign In
                </Button>
              </Link>
            )}
          </div>
        </div>

        {/* Layout */}
        <div className="grid grid-cols-1 gap-8 lg:grid-cols-12 lg:items-start">
          {/* Side Tabs */}
          <nav
            aria-label="Settings sections"
            className="flex flex-row gap-1.5 overflow-x-auto pb-1 lg:col-span-3 lg:flex-col"
          >
            {TABS.map((tab) => {
              const Icon = tab.icon;
              const active = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setActiveTab(tab.id)}
                  className={`flex shrink-0 items-center gap-2.5 rounded-xl px-4 py-2.5 text-sm font-medium transition cursor-pointer ${
                    active
                      ? "bg-foreground text-white shadow-xs"
                      : "border border-border bg-surface text-foreground-muted hover:text-foreground lg:border-transparent lg:bg-transparent lg:hover:bg-surface-muted"
                  }`}
                >
                  <Icon className="h-4 w-4" />
                  {tab.label}
                </button>
              );
            })}
          </nav>

          {/* Main Content Panel */}
          <div className="lg:col-span-9">
            {activeTab === "profile" && (
              <ProfileAccountForm
                key={`${user.fullName}-${user.email}-${user.homeCity}-${user.bio}`}
                user={user}
                onSaveLocal={updateProfile}
                pushToast={pushToast}
              />
            )}

            {activeTab === "preferences" && (
              <PreferencesForm
                key={`${settings.preferredCurrency}-${settings.distanceUnit}-${settings.defaultPace}-${settings.defaultInterests.join(",")}`}
                settings={settings}
                onSaveLocal={updateSettings}
                pushToast={pushToast}
              />
            )}

            {activeTab === "notifications" && (
              <Card className="space-y-5">
                <div className="border-b border-border pb-4">
                  <h2 className="text-lg font-semibold text-foreground">
                    Notifications & Alerts
                  </h2>
                  <p className="text-xs text-foreground-muted">
                    Choose which trip updates and budget signals you want to
                    receive.
                  </p>
                </div>

                <div className="divide-y divide-border">
                  {(
                    [
                      {
                        key: "tripReminders",
                        title: "Pre-Departure Reminders",
                        desc: "Check-in reminders 72 hours and 24 hours before each trip starts.",
                      },
                      {
                        key: "weatherAlerts",
                        title: "Weather & Replan Signals",
                        desc: "Highlight outdoor itinerary blocks when heavy rain is forecast.",
                      },
                      {
                        key: "budgetThresholds",
                        title: "Budget Threshold Alerts",
                        desc: "Notify when itemized trip expenses exceed 90% of target budget.",
                      },
                      {
                        key: "weeklyDigest",
                        title: "Curated Destination Digest",
                        desc: "Occasional seasonal guides and neighborhood route notes.",
                      },
                    ] as const
                  ).map((item) => {
                    const enabled = settings.notifications[item.key];
                    return (
                      <div
                        key={item.key}
                        className="flex items-center justify-between gap-4 py-4 first:pt-1 last:pb-1"
                      >
                        <div>
                          <p className="text-sm font-semibold text-foreground">
                            {item.title}
                          </p>
                          <p className="text-xs text-foreground-muted">
                            {item.desc}
                          </p>
                        </div>
                        <button
                          type="button"
                          role="switch"
                          aria-checked={enabled}
                          onClick={() => toggleNotification(item.key)}
                          className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition cursor-pointer ${
                            enabled ? "bg-accent" : "bg-surface-muted"
                          }`}
                        >
                          <span
                            className={`inline-block h-4.5 w-4.5 rounded-full bg-white shadow-xs transition-transform ${
                              enabled ? "translate-x-5.5" : "translate-x-1"
                            }`}
                          />
                        </button>
                      </div>
                    );
                  })}
                </div>
              </Card>
            )}

            {activeTab === "workspace" && (
              <div className="space-y-5">
                <Card className="space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border pb-4">
                    <div>
                      <h2 className="text-lg font-semibold text-foreground">
                        FastAPI Backend Connection
                      </h2>
                      <p className="text-xs text-foreground-muted">
                        Configured via public environment variable{" "}
                        <code className="font-mono text-foreground">
                          NEXT_PUBLIC_API_URL
                        </code>
                        .
                      </p>
                    </div>
                    <Badge
                      tone={
                        backendStatus === "connected"
                          ? "emerald"
                          : backendStatus === "checking"
                            ? "amber"
                            : "coral"
                      }
                    >
                      {backendStatus === "connected"
                        ? "Healthy"
                        : backendStatus === "checking"
                          ? "Checking"
                          : "Offline"}
                    </Badge>
                  </div>

                  <div className="grid grid-cols-1 gap-4 rounded-2xl border border-border bg-background p-4 sm:grid-cols-2">
                    <div>
                      <p className="text-[11px] font-semibold uppercase tracking-wider text-foreground-muted">
                        Configured Base URL
                      </p>
                      <p className="mt-1 font-mono text-sm font-medium text-foreground">
                        {env.apiBaseUrl}
                      </p>
                    </div>
                    <div>
                      <p className="text-[11px] font-semibold uppercase tracking-wider text-foreground-muted">
                        Health Endpoint (/api/health)
                      </p>
                      <p className="mt-1 text-sm text-foreground">
                        {backendMessage}
                      </p>
                    </div>
                  </div>

                  <div className="flex flex-wrap gap-2.5">
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => void recheckBackend()}
                      leftIcon={
                        <RefreshCw
                          className={`h-3.5 w-3.5 ${
                            backendStatus === "checking" ? "animate-spin" : ""
                          }`}
                        />
                      }
                    >
                      Test /api/health
                    </Button>
                  </div>
                </Card>

                <Card className="space-y-4">
                  <div className="border-b border-border pb-4">
                    <h2 className="text-lg font-semibold text-foreground">
                      Workspace Data Management
                    </h2>
                    <p className="text-xs text-foreground-muted">
                      Export all itineraries as JSON or restore the 4 curated
                      sample trips.
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-3">
                    <Button
                      variant="outline"
                      size="md"
                      onClick={handleExportWorkspace}
                      leftIcon={<Download className="h-4 w-4" />}
                    >
                      Export Workspace JSON ({trips.length} trips)
                    </Button>
                    <Button
                      variant="outline"
                      size="md"
                      onClick={resetSampleData}
                      leftIcon={<RotateCcw className="h-4 w-4" />}
                    >
                      Restore Sample Trips
                    </Button>
                    <Link href="/dashboard">
                      <Button
                        variant="ghost"
                        size="md"
                        leftIcon={<Compass className="h-4 w-4" />}
                      >
                        Go to Dashboard
                      </Button>
                    </Link>
                  </div>
                </Card>
              </div>
            )}

            {activeTab === "security" && (
              <Card>
                <form onSubmit={handlePasswordChange} className="space-y-5">
                  <div className="border-b border-border pb-4">
                    <h2 className="text-lg font-semibold text-foreground">
                      Password & Session Security
                    </h2>
                    <p className="text-xs text-foreground-muted">
                      Update your account password through FastAPI authentication.
                    </p>
                  </div>

                  {passwordError && (
                    <p className="rounded-xl border border-coral/25 bg-coral/10 px-3.5 py-2.5 text-xs font-medium text-coral">
                      {passwordError}
                    </p>
                  )}

                  <Input
                    id="sec-current"
                    label="Current Password"
                    type="password"
                    value={currentPassword}
                    onChange={(e) => setCurrentPassword(e.target.value)}
                    leftIcon={<Lock className="h-4 w-4" />}
                  />
                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                    <Input
                      id="sec-new"
                      label="New Password"
                      type="password"
                      value={newPassword}
                      onChange={(e) => setNewPassword(e.target.value)}
                      leftIcon={<Lock className="h-4 w-4" />}
                    />
                    <Input
                      id="sec-confirm"
                      label="Confirm New Password"
                      type="password"
                      value={confirmPassword}
                      onChange={(e) => setConfirmPassword(e.target.value)}
                      leftIcon={<Lock className="h-4 w-4" />}
                    />
                  </div>

                  <div className="flex items-center justify-between border-t border-border pt-4">
                    <Button
                      type="button"
                      variant="danger"
                      size="sm"
                      onClick={signOut}
                      leftIcon={<LogOut className="h-3.5 w-3.5" />}
                    >
                      Sign Out Session
                    </Button>
                    <Button
                      type="submit"
                      variant="primary"
                      loading={savingPassword}
                    >
                      Update Password
                    </Button>
                  </div>
                </form>
              </Card>
            )}
          </div>
        </div>
      </div>
    </AppShell>
  );
}
