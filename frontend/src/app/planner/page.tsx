"use client";

import React, { Suspense, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import {
  Calendar,
  Clock,
  MapPin,
  Minus,
  Plus,
  Sparkles,
  Users,
  Wallet,
} from "lucide-react";
import { AppShell } from "@/components/layout/AppShell";
import { AlertBox } from "@/components/ui/AlertBox";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { Input, Select, Textarea } from "@/components/ui/Input";
import { PageHeader } from "@/components/ui/PageHeader";
import { DashboardSkeleton } from "@/components/ui/Skeleton";
import { useRoamWise } from "@/context/RoamWiseProvider";
import { describeError } from "@/lib/api";
import { INTEREST_OPTIONS, PLANNER_DESTINATIONS } from "@/lib/destinations";
import { addDaysToIsoDate, formatPKR, todayIso } from "@/lib/format";
import { plannerService } from "@/lib/services";

function StepHeader({ step, title, aside }: { step: string; title: string; aside?: React.ReactNode }) {
  return (
    <div className="flex items-center justify-between border-b border-border pb-3.5">
      <div className="flex items-center gap-2.5">
        <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-accent/10 font-mono text-xs font-bold text-accent">
          {step}
        </span>
        <h2 className="text-base font-semibold text-foreground">{title}</h2>
      </div>
      {aside}
    </div>
  );
}

function Counter({
  label,
  hint,
  value,
  min,
  max,
  onChange,
}: {
  label: string;
  hint: string;
  value: number;
  min: number;
  max: number;
  onChange: (v: number) => void;
}) {
  return (
    <div className="flex items-center justify-between rounded-2xl border border-border bg-background px-4 py-3">
      <div>
        <p className="text-sm font-semibold text-foreground">{label}</p>
        <p className="text-xs text-foreground-muted">{hint}</p>
      </div>
      <div className="flex items-center gap-2.5">
        <button
          type="button"
          onClick={() => onChange(Math.max(min, value - 1))}
          disabled={value <= min}
          className="flex h-8 w-8 items-center justify-center rounded-lg border border-border bg-surface text-foreground hover:bg-surface-muted disabled:opacity-40 cursor-pointer"
          aria-label={`Decrease ${label.toLowerCase()}`}
        >
          <Minus className="h-3.5 w-3.5" />
        </button>
        <span className="w-6 text-center font-mono text-sm font-semibold">{value}</span>
        <button
          type="button"
          onClick={() => onChange(Math.min(max, value + 1))}
          disabled={value >= max}
          className="flex h-8 w-8 items-center justify-center rounded-lg border border-border bg-surface text-foreground hover:bg-surface-muted disabled:opacity-40 cursor-pointer"
          aria-label={`Increase ${label.toLowerCase()}`}
        >
          <Plus className="h-3.5 w-3.5" />
        </button>
      </div>
    </div>
  );
}

function PlannerForm() {
  const router = useRouter();
  const params = useSearchParams();
  const { isAuthenticated, user, pushToast } = useRoamWise();

  const initialDestination = PLANNER_DESTINATIONS.find(
    (d) => d.toLowerCase() === (params.get("destination") ?? "").toLowerCase()
  );
  const [destination, setDestination] = useState<string>(initialDestination ?? "");
  const [startDate, setStartDate] = useState(addDaysToIsoDate(todayIso(), 14));
  const [duration, setDuration] = useState(4);
  const [travelers, setTravelers] = useState(2);
  const [budget, setBudget] = useState(150000);
  const [interests, setInterests] = useState<string[]>(["Mountains & Glaciers", "Local Food & Chai"]);
  const [preferences, setPreferences] = useState("");
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [apiError, setApiError] = useState<string | null>(null);
  const [generating, setGenerating] = useState(false);

  const toggleInterest = (interest: string) =>
    setInterests((prev) =>
      prev.includes(interest) ? prev.filter((i) => i !== interest) : [...prev, interest].slice(0, 8)
    );

  const validate = () => {
    const found: Record<string, string> = {};
    if (!startDate || startDate < todayIso()) found.startDate = "Choose today or a future date.";
    if (duration < 1 || duration > 30) found.duration = "Trips can be 1–30 days.";
    if (travelers < 1 || travelers > 20) found.travelers = "Plan for 1–20 travelers.";
    if (!Number.isFinite(budget) || budget <= 0) found.budget = "Enter a budget above zero.";
    if (interests.length === 0) found.interests = "Pick at least one interest.";
    if (preferences.length > 1000) found.preferences = "Keep notes under 1000 characters.";
    setErrors(found);
    return Object.keys(found).length === 0;
  };

  const generate = async (e: React.FormEvent) => {
    e.preventDefault();
    setApiError(null);
    if (!isAuthenticated) {
      router.push(`/sign-in?next=${encodeURIComponent("/planner")}`);
      return;
    }
    if (user?.role !== "customer") {
      setApiError("The AI planner is available to customer accounts.");
      return;
    }
    if (!validate()) return;
    setGenerating(true);
    try {
      const plan = await plannerService.create({
        destination: destination || null,
        budget_pkr: budget.toFixed(2),
        duration_days: duration,
        travelers,
        interests,
        start_date: startDate,
        preferences: preferences.trim() || null,
      });
      pushToast({ variant: "success", title: "Itinerary ready", description: plan.title });
      router.push(`/trips/${plan.id}`);
    } catch (err) {
      setApiError(describeError(err, "The AI planner could not create an itinerary."));
      setGenerating(false);
    }
  };

  return (
    <div className="space-y-8">
      <PageHeader
        eyebrow="AI Travel Planner"
        title="Design a trip"
        accent="around you."
        description="Tell us your budget, dates and interests. Our AI builds a day-by-day Pakistan itinerary with PKR cost estimates, and saves it to your account."
      />

      <form onSubmit={generate} className="grid grid-cols-1 gap-6 lg:grid-cols-3" noValidate>
        <div className="space-y-6 lg:col-span-2">
          <Card className="space-y-5">
            <StepHeader step="01" title="Destination & Dates" />
            <Select
              id="planner-destination"
              label="Destination"
              value={destination}
              onChange={(e) => setDestination(e.target.value)}
              hint="Leave on “Let AI recommend” to get a suggestion that fits your interests."
            >
              <option value="">Let AI recommend</option>
              {PLANNER_DESTINATIONS.map((d) => (
                <option key={d} value={d}>
                  {d}
                </option>
              ))}
            </Select>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <Input
                id="planner-start"
                label="Start date"
                type="date"
                min={todayIso()}
                value={startDate}
                onChange={(e) => setStartDate(e.target.value)}
                error={errors.startDate}
                leftIcon={<Calendar className="h-4 w-4" />}
              />
              <Input
                id="planner-duration"
                label="Trip length (days)"
                type="number"
                min={1}
                max={30}
                value={duration}
                onChange={(e) => setDuration(Number(e.target.value))}
                error={errors.duration}
                leftIcon={<Clock className="h-4 w-4" />}
              />
            </div>
          </Card>

          <Card className="space-y-5">
            <StepHeader
              step="02"
              title="Budget"
              aside={
                <span className="font-mono text-xs font-semibold text-accent">
                  ~{formatPKR(budget / Math.max(1, duration))} / day
                </span>
              }
            />
            <Input
              id="planner-budget"
              label="Total budget for the group (PKR)"
              type="number"
              min={1000}
              step={1000}
              value={budget}
              onChange={(e) => setBudget(Number(e.target.value))}
              error={errors.budget}
              leftIcon={<Wallet className="h-4 w-4" />}
            />
            <input
              aria-label="Budget slider"
              type="range"
              min={15000}
              max={1000000}
              step={5000}
              value={Math.min(1000000, Math.max(15000, budget))}
              onChange={(e) => setBudget(Number(e.target.value))}
              className="w-full accent-accent cursor-pointer"
            />
          </Card>

          <Card className="space-y-5">
            <StepHeader
              step="03"
              title="Travelers & Interests"
              aside={
                <span className="inline-flex items-center gap-1 font-mono text-xs text-foreground-muted">
                  <Users className="h-3.5 w-3.5" />
                  {travelers} total
                </span>
              }
            />
            <Counter
              label="Travelers"
              hint="Everyone in your group"
              value={travelers}
              min={1}
              max={20}
              onChange={setTravelers}
            />
            <div>
              <p className="mb-2 text-xs font-semibold uppercase tracking-wider text-foreground-muted">
                Interests ({interests.length}/8)
              </p>
              <div className="flex flex-wrap gap-2">
                {INTEREST_OPTIONS.map((interest) => {
                  const active = interests.includes(interest);
                  return (
                    <button
                      key={interest}
                      type="button"
                      onClick={() => toggleInterest(interest)}
                      className={`rounded-full border px-3 py-1.5 text-xs font-medium transition cursor-pointer ${
                        active
                          ? "border-accent bg-accent/10 text-accent"
                          : "border-border bg-background text-foreground-muted hover:border-foreground/30 hover:text-foreground"
                      }`}
                    >
                      {interest}
                    </button>
                  );
                })}
              </div>
              {errors.interests && (
                <p className="mt-1.5 text-xs font-medium text-coral">{errors.interests}</p>
              )}
            </div>
            <Textarea
              id="planner-notes"
              label="Anything else? (optional)"
              placeholder="e.g. travelling with elderly parents, prefer short drives, vegetarian food"
              maxLength={1000}
              value={preferences}
              onChange={(e) => setPreferences(e.target.value)}
              error={errors.preferences}
            />
          </Card>
        </div>

        <div>
          <Card className="space-y-4 lg:sticky lg:top-24">
            <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-accent/10 text-accent">
              <Sparkles className="h-5 w-5" />
            </div>
            <h2 className="text-lg font-semibold text-foreground">Your trip brief</h2>
            <dl className="space-y-2 text-sm">
              <div className="flex justify-between">
                <dt className="text-foreground-muted">Destination</dt>
                <dd className="inline-flex items-center gap-1 font-medium">
                  <MapPin className="h-3.5 w-3.5 text-accent" />
                  {destination || "AI pick"}
                </dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-foreground-muted">Length</dt>
                <dd className="font-medium">{duration} days</dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-foreground-muted">Travelers</dt>
                <dd className="font-medium">{travelers}</dd>
              </div>
              <div className="flex justify-between border-t border-border pt-2">
                <dt className="text-foreground-muted">Budget</dt>
                <dd className="font-mono font-semibold">{formatPKR(budget)}</dd>
              </div>
            </dl>
            {apiError && <AlertBox title="Itinerary not generated">{apiError}</AlertBox>}
            <Button type="submit" variant="secondary" size="lg" className="w-full" loading={generating}>
              {isAuthenticated ? "Generate itinerary" : "Sign in to generate"}
            </Button>
            {generating && (
              <p className="text-center text-xs text-foreground-muted">
                This can take up to a minute.
              </p>
            )}
            <p className="text-[11px] leading-relaxed text-foreground-muted">
              AI suggestions are estimates. Confirm opening hours, road conditions and
              prices locally before you travel.
            </p>
          </Card>
        </div>
      </form>
    </div>
  );
}

export default function PlannerPage() {
  return (
    <AppShell>
      <Suspense fallback={<DashboardSkeleton />}>
        <PlannerForm />
      </Suspense>
    </AppShell>
  );
}
