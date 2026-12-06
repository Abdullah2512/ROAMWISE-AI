"use client";

import React, { Suspense, useMemo, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import {
  AlertCircle,
  ArrowRight,
  Calendar,
  Check,
  Compass,
  FilePlus2,
  MapPin,
  Minus,
  Plus,
  Sparkles,
  Users,
  Wallet,
} from "lucide-react";
import { AppShell } from "@/components/layout/AppShell";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { DestinationArtwork } from "@/components/ui/DestinationArtwork";
import { Input, Select, Textarea } from "@/components/ui/Input";
import { Skeleton } from "@/components/ui/Skeleton";
import { BackendStatusBanner } from "@/components/ui/StateViews";
import { useRoamWise } from "@/context/RoamWiseProvider";
import {
  buildSampleTemplateTrip,
  inferCoverSlug,
  INTEREST_OPTIONS,
  POPULAR_DESTINATIONS,
} from "@/data/sample-data";
import { ApiError, tripService } from "@/lib/api";
import { calculateTripDays, formatCurrency } from "@/lib/format";
import type {
  BudgetTier,
  CurrencyCode,
  TravelPace,
  TripPlanRequest,
} from "@/types/travel";

const BUDGET_TIERS: {
  value: BudgetTier;
  label: string;
  desc: string;
  perDayUsd: number;
  perDayPkr: number;
}[] = [
  {
    value: "shoestring",
    label: "Backpacker",
    desc: "Guesthouses & local vans",
    perDayUsd: 35,
    perDayPkr: 9500,
  },
  {
    value: "balanced",
    label: "Balanced",
    desc: "Comfort stays & local cafés",
    perDayUsd: 65,
    perDayPkr: 18000,
  },
  {
    value: "comfort",
    label: "Comfort",
    desc: "Scenic resorts & private SUV",
    perDayUsd: 110,
    perDayPkr: 30000,
  },
  {
    value: "luxury",
    label: "Luxury",
    desc: "Boutique lodges & 4x4 guide",
    perDayUsd: 190,
    perDayPkr: 52000,
  },
];

const PACE_OPTIONS: { value: TravelPace; label: string; desc: string }[] = [
  {
    value: "relaxed",
    label: "Relaxed",
    desc: "2–3 stops/day, unhurried mornings",
  },
  {
    value: "balanced",
    label: "Balanced",
    desc: "3–4 stops/day with café breaks",
  },
  {
    value: "fast",
    label: "Fast-Paced",
    desc: "5+ stops/day, early departures",
  },
];

function TripPlannerInner() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { settings, addTrip, pushToast } = useRoamWise();

  const qTravelersRaw = searchParams.get("travelers");
  const initialAdults = (() => {
    if (!qTravelersRaw) return 2;
    const parsed = Number.parseInt(qTravelersRaw, 10);
    return !Number.isNaN(parsed) && parsed >= 1 && parsed <= 12 ? parsed : 2;
  })();

  const [destination, setDestination] = useState(
    () => searchParams.get("destination") ?? ""
  );
  const [startDate, setStartDate] = useState(
    () => searchParams.get("start") ?? "2027-05-14"
  );
  const [endDate, setEndDate] = useState(
    () => searchParams.get("end") ?? "2027-05-18"
  );
  const [currency, setCurrency] = useState<CurrencyCode>(
    settings.preferredCurrency || "PKR"
  );
  const [budgetTier, setBudgetTier] = useState<BudgetTier>("balanced");
  const [budgetTotal, setBudgetTotal] = useState(
    (settings.preferredCurrency || "PKR") === "PKR" ? 90000 : 450
  );
  const [adults, setAdults] = useState(initialAdults);
  const [children, setChildren] = useState(0);
  const [pace, setPace] = useState<TravelPace>(
    settings.defaultPace || "balanced"
  );
  const [interests, setInterests] = useState<string[]>(
    settings.defaultInterests.length > 0
      ? settings.defaultInterests
      : ["Architecture & Design", "Culinary & Street Food"]
  );
  const [notes, setNotes] = useState("");

  const [errors, setErrors] = useState<Record<string, string>>({});
  const [submitting, setSubmitting] = useState(false);
  const [backendPromptNotice, setBackendPromptNotice] = useState<string | null>(
    null
  );

  const totalDays = useMemo(
    () => calculateTripDays(startDate, endDate),
    [startDate, endDate]
  );

  const totalTravelers = adults + children;
  const perDayBudget = Math.round(budgetTotal / Math.max(1, totalDays));
  const perPersonBudget = Math.round(budgetTotal / Math.max(1, totalTravelers));
  const coverSlug = inferCoverSlug(destination || "hunza");

  const toggleInterest = (item: string) => {
    setInterests((prev) =>
      prev.includes(item) ? prev.filter((i) => i !== item) : [...prev, item]
    );
  };

  const applyTierPreset = (tier: (typeof BUDGET_TIERS)[number]) => {
    setBudgetTier(tier.value);
    const basePerDay = currency === "PKR" ? tier.perDayPkr : tier.perDayUsd;
    const suggested = Math.max(
      currency === "PKR" ? 15000 : 150,
      basePerDay * totalDays * Math.max(1, Math.ceil(totalTravelers * 0.65))
    );
    setBudgetTotal(suggested);
  };

  const validateForm = (): boolean => {
    const next: Record<string, string> = {};
    if (!destination.trim() || destination.trim().length < 2) {
      next.destination = "Enter a destination city or region.";
    }
    if (!startDate) {
      next.startDate = "Select a departure date.";
    }
    if (!endDate || endDate < startDate) {
      next.endDate = "Return date must be on or after the departure date.";
    }
    if (budgetTotal < 100) {
      next.budgetTotal = "Enter a realistic trip budget (at least 100).";
    }
    if (interests.length === 0) {
      next.interests = "Pick at least one interest to guide the route.";
    }
    setErrors(next);
    return Object.keys(next).length === 0;
  };

  const buildPayload = (): TripPlanRequest => ({
    destination: destination.trim(),
    startDate,
    endDate,
    budgetTotal,
    currency,
    budgetTier,
    travelersAdults: adults,
    travelersChildren: children,
    pace,
    interests,
    notes: notes.trim() || undefined,
  });

  const handlePlanSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBackendPromptNotice(null);
    if (!validateForm()) return;

    const payload = buildPayload();
    setSubmitting(true);

    try {
      const createdTrip = await tripService.planItinerary(payload);
      addTrip(createdTrip);
      pushToast({
        variant: "success",
        title: "Itinerary generated",
        description: `Created "${createdTrip.title}" from FastAPI.`,
      });
      router.push(`/trips/${createdTrip.id}`);
    } catch (error) {
      if (
        error instanceof ApiError &&
        (error.isNetworkError || error.isNotImplemented)
      ) {
        setBackendPromptNotice(
          error.isNotImplemented
            ? "The FastAPI endpoint POST /api/trips/plan is not implemented on your backend yet. RoamWise will never fabricate AI output—choose below to open a clearly labeled local sample template or start from a blank draft."
            : "Unable to reach the FastAPI server at the configured URL. You can still launch a local sample template or blank draft to use the full itinerary studio."
        );
      } else {
        setBackendPromptNotice(
          error instanceof Error
            ? error.message
            : "Trip generation failed on the backend."
        );
      }
    } finally {
      setSubmitting(false);
    }
  };

  const handleCreateLocalTrip = (mode: "sample" | "draft") => {
    if (!validateForm()) return;
    const trip = buildSampleTemplateTrip(buildPayload(), mode);
    addTrip(trip);
    pushToast({
      variant: mode === "sample" ? "info" : "success",
      title:
        mode === "sample"
          ? "Sample template itinerary created"
          : "Blank draft itinerary created",
      description: `Opened "${trip.title}" in the itinerary studio.`,
    });
    router.push(`/trips/${trip.id}`);
  };

  return (
    <div className="space-y-8">
      {/* Page Header */}
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div className="space-y-1">
          <Badge tone="accent">Trip Planner</Badge>
          <h1 className="text-2xl font-bold tracking-tight text-foreground sm:text-3xl">
            Plan your{" "}
            <span className="font-serif font-normal italic text-accent">
              Pakistan route.
            </span>
          </h1>
          <p className="text-sm text-foreground-muted">
            Set destination, dates, budget, and interests.
          </p>
        </div>
      </div>

      <BackendStatusBanner compact />

      <form
        onSubmit={handlePlanSubmit}
        noValidate
        className="grid grid-cols-1 gap-8 lg:grid-cols-12 lg:items-start"
      >
        {/* Left Form Column */}
        <div className="space-y-6 lg:col-span-8">
          {/* Step 1: Destination & Dates */}
          <Card className="space-y-5">
            <div className="flex items-center justify-between border-b border-border pb-3.5">
              <div className="flex items-center gap-2.5">
                <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-accent/10 font-mono text-xs font-bold text-accent">
                  01
                </span>
                <h2 className="text-base font-semibold text-foreground">
                  Destination & Travel Window
                </h2>
              </div>
              <span className="font-mono text-xs text-foreground-muted">
                {totalDays} {totalDays === 1 ? "day" : "days"}
              </span>
            </div>

            <Input
              id="planner-destination"
              label="Destination City or Valley"
              placeholder="e.g., Hunza Valley, Skardu, Swat, Lahore"
              value={destination}
              onChange={(e) => setDestination(e.target.value)}
              error={errors.destination}
              leftIcon={<MapPin className="h-4 w-4" />}
            />

            <div className="flex flex-wrap items-center gap-2">
              <span className="text-xs font-medium text-foreground-muted">
                Suggestions:
              </span>
              {POPULAR_DESTINATIONS.map((dest) => (
                <button
                  key={dest.slug}
                  type="button"
                  onClick={() => {
                    setDestination(`${dest.name}, ${dest.country}`);
                    setErrors((prev) => ({ ...prev, destination: "" }));
                  }}
                  className={`rounded-full border px-3 py-1 text-xs font-medium transition cursor-pointer ${
                    destination.toLowerCase().includes(dest.slug)
                      ? "border-accent bg-accent/10 text-accent"
                      : "border-border bg-background text-foreground-muted hover:border-foreground/30 hover:text-foreground"
                  }`}
                >
                  {dest.name}
                </button>
              ))}
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <Input
                id="planner-start"
                label="Departure Date"
                type="date"
                value={startDate}
                onChange={(e) => {
                  const val = e.target.value;
                  setStartDate(val);
                  if (endDate && val > endDate) {
                    setEndDate(val);
                  }
                }}
                error={errors.startDate}
                leftIcon={<Calendar className="h-4 w-4" />}
              />
              <Input
                id="planner-end"
                label="Return Date"
                type="date"
                min={startDate}
                value={endDate}
                onChange={(e) => setEndDate(e.target.value)}
                error={errors.endDate}
                leftIcon={<Calendar className="h-4 w-4" />}
              />
            </div>
          </Card>

          {/* Step 2: Budget & Currency */}
          <Card className="space-y-5">
            <div className="flex items-center justify-between border-b border-border pb-3.5">
              <div className="flex items-center gap-2.5">
                <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-accent/10 font-mono text-xs font-bold text-accent">
                  02
                </span>
                <h2 className="text-base font-semibold text-foreground">
                  Budget & Spending Style
                </h2>
              </div>
              <span className="font-mono text-xs font-semibold text-accent">
                ~{formatCurrency(perDayBudget, currency)} / day
              </span>
            </div>

            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              {BUDGET_TIERS.map((tier) => {
                const selected = budgetTier === tier.value;
                return (
                  <button
                    key={tier.value}
                    type="button"
                    onClick={() => applyTierPreset(tier)}
                    className={`rounded-2xl border p-3.5 text-left transition cursor-pointer ${
                      selected
                        ? "border-accent bg-accent/8 ring-1 ring-accent/30"
                        : "border-border bg-background hover:border-foreground/25"
                    }`}
                  >
                    <p className="text-sm font-semibold text-foreground">
                      {tier.label}
                    </p>
                    <p className="mt-1 text-[11px] leading-snug text-foreground-muted">
                      {tier.desc}
                    </p>
                  </button>
                );
              })}
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-12 sm:items-end">
              <div className="sm:col-span-4">
                <Select
                  id="planner-currency"
                  label="Currency"
                  value={currency}
                  onChange={(e) => {
                    const nextCur = e.target.value as CurrencyCode;
                    setCurrency(nextCur);
                    if (nextCur === "PKR" && budgetTotal < 5000) {
                      setBudgetTotal(85000);
                    } else if (nextCur !== "PKR" && budgetTotal > 10000) {
                      setBudgetTotal(450);
                    }
                  }}
                >
                  <option value="PKR">PKR (Rs)</option>
                  <option value="USD">USD ($)</option>
                  <option value="EUR">EUR (€)</option>
                  <option value="GBP">GBP (£)</option>
                  <option value="JPY">JPY (¥)</option>
                </Select>
              </div>
              <div className="sm:col-span-8">
                <Input
                  id="planner-budget"
                  label="Total Target Budget"
                  type="number"
                  min={100}
                  step={50}
                  value={budgetTotal}
                  onChange={(e) =>
                    setBudgetTotal(Math.max(0, Number(e.target.value)))
                  }
                  error={errors.budgetTotal}
                  leftIcon={<Wallet className="h-4 w-4" />}
                />
              </div>
            </div>

            <div>
              <input
                aria-label="Budget slider"
                type="range"
                min={currency === "PKR" ? 15000 : 150}
                max={currency === "PKR" ? 400000 : 8000}
                step={currency === "PKR" ? 5000 : 50}
                value={Math.min(currency === "PKR" ? 400000 : 8000, budgetTotal)}
                onChange={(e) => setBudgetTotal(Number(e.target.value))}
                className="w-full accent-accent cursor-pointer"
              />
              <div className="mt-2 flex flex-wrap items-center justify-between gap-2 text-[11px] text-foreground-muted">
                <span>
                  Estimated allocation: Lodging{" "}
                  <strong className="text-foreground">
                    {formatCurrency(budgetTotal * 0.42, currency)}
                  </strong>{" "}
                  · Dining{" "}
                  <strong className="text-foreground">
                    {formatCurrency(budgetTotal * 0.28, currency)}
                  </strong>{" "}
                  · Activities & Transit{" "}
                  <strong className="text-foreground">
                    {formatCurrency(budgetTotal * 0.3, currency)}
                  </strong>
                </span>
              </div>
            </div>
          </Card>

          {/* Step 3: Travelers & Pace */}
          <Card className="space-y-5">
            <div className="flex items-center justify-between border-b border-border pb-3.5">
              <div className="flex items-center gap-2.5">
                <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-accent/10 font-mono text-xs font-bold text-accent">
                  03
                </span>
                <h2 className="text-base font-semibold text-foreground">
                  Travelers & Daily Pace
                </h2>
              </div>
              <span className="inline-flex items-center gap-1 font-mono text-xs text-foreground-muted">
                <Users className="h-3.5 w-3.5" />
                {totalTravelers} total
              </span>
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div className="flex items-center justify-between rounded-2xl border border-border bg-background px-4 py-3">
                <div>
                  <p className="text-sm font-semibold text-foreground">Adults</p>
                  <p className="text-xs text-foreground-muted">Ages 13+</p>
                </div>
                <div className="flex items-center gap-2.5">
                  <button
                    type="button"
                    onClick={() => setAdults((a) => Math.max(1, a - 1))}
                    className="flex h-8 w-8 items-center justify-center rounded-lg border border-border bg-surface text-foreground hover:bg-surface-muted cursor-pointer"
                    aria-label="Decrease adults"
                  >
                    <Minus className="h-3.5 w-3.5" />
                  </button>
                  <span className="w-6 text-center font-mono text-sm font-semibold">
                    {adults}
                  </span>
                  <button
                    type="button"
                    onClick={() => setAdults((a) => Math.min(12, a + 1))}
                    className="flex h-8 w-8 items-center justify-center rounded-lg border border-border bg-surface text-foreground hover:bg-surface-muted cursor-pointer"
                    aria-label="Increase adults"
                  >
                    <Plus className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>

              <div className="flex items-center justify-between rounded-2xl border border-border bg-background px-4 py-3">
                <div>
                  <p className="text-sm font-semibold text-foreground">
                    Children
                  </p>
                  <p className="text-xs text-foreground-muted">Ages 0–12</p>
                </div>
                <div className="flex items-center gap-2.5">
                  <button
                    type="button"
                    onClick={() => setChildren((c) => Math.max(0, c - 1))}
                    className="flex h-8 w-8 items-center justify-center rounded-lg border border-border bg-surface text-foreground hover:bg-surface-muted cursor-pointer"
                    aria-label="Decrease children"
                  >
                    <Minus className="h-3.5 w-3.5" />
                  </button>
                  <span className="w-6 text-center font-mono text-sm font-semibold">
                    {children}
                  </span>
                  <button
                    type="button"
                    onClick={() => setChildren((c) => Math.min(10, c + 1))}
                    className="flex h-8 w-8 items-center justify-center rounded-lg border border-border bg-surface text-foreground hover:bg-surface-muted cursor-pointer"
                    aria-label="Increase children"
                  >
                    <Plus className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              {PACE_OPTIONS.map((opt) => {
                const selected = pace === opt.value;
                return (
                  <button
                    key={opt.value}
                    type="button"
                    onClick={() => setPace(opt.value)}
                    className={`rounded-2xl border p-3.5 text-left transition cursor-pointer ${
                      selected
                        ? "border-accent bg-accent/8 ring-1 ring-accent/30"
                        : "border-border bg-background hover:border-foreground/25"
                    }`}
                  >
                    <p className="text-sm font-semibold text-foreground">
                      {opt.label}
                    </p>
                    <p className="mt-1 text-xs text-foreground-muted">
                      {opt.desc}
                    </p>
                  </button>
                );
              })}
            </div>
          </Card>

          {/* Step 4: Interests & Notes */}
          <Card className="space-y-5">
            <div className="flex items-center justify-between border-b border-border pb-3.5">
              <div className="flex items-center gap-2.5">
                <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-accent/10 font-mono text-xs font-bold text-accent">
                  04
                </span>
                <h2 className="text-base font-semibold text-foreground">
                  Interests & Preferences
                </h2>
              </div>
              <span className="font-mono text-xs text-foreground-muted">
                {interests.length} selected
              </span>
            </div>

            <div className="flex flex-wrap gap-2">
              {INTEREST_OPTIONS.map((item) => {
                const active = interests.includes(item);
                return (
                  <button
                    key={item}
                    type="button"
                    onClick={() => toggleInterest(item)}
                    className={`inline-flex items-center gap-1.5 rounded-full border px-3.5 py-1.5 text-xs font-medium transition cursor-pointer ${
                      active
                        ? "border-accent bg-accent text-white"
                        : "border-border bg-background text-foreground-muted hover:border-foreground/30 hover:text-foreground"
                    }`}
                  >
                    {active && <Check className="h-3.5 w-3.5" />}
                    {item}
                  </button>
                );
              })}
            </div>
            {errors.interests && (
              <p className="text-xs font-medium text-coral">{errors.interests}</p>
            )}

            <Textarea
              id="planner-notes"
              label="Special Requests or Constraints (Optional)"
              placeholder="e.g., Vegetarian dining options, arriving at 10 AM, avoid overnight buses, celebrating an anniversary..."
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
            />
          </Card>
        </div>

        {/* Right Sticky Blueprint Sidebar */}
        <aside className="lg:col-span-4 lg:sticky lg:top-24 space-y-5">
          <Card padding="none" className="overflow-hidden">
            <div className="relative h-36">
              <DestinationArtwork
                slug={coverSlug}
                label="Trip Blueprint"
                className="h-full w-full"
              />
              <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/65 to-transparent p-4 text-white">
                <p className="text-lg font-semibold leading-tight">
                  {destination.trim() || "Choose a destination"}
                </p>
                <p className="mt-0.5 font-mono text-xs text-white/80">
                  {totalDays} {totalDays === 1 ? "Day" : "Days"} · {totalTravelers}{" "}
                  {totalTravelers === 1 ? "Traveler" : "Travelers"}
                </p>
              </div>
            </div>

            <div className="space-y-4 p-5">
              <div className="space-y-2.5 text-xs">
                <div className="flex items-center justify-between border-b border-border/70 pb-2">
                  <span className="text-foreground-muted">Dates</span>
                  <span className="font-mono font-medium text-foreground">
                    {startDate} → {endDate}
                  </span>
                </div>
                <div className="flex items-center justify-between border-b border-border/70 pb-2">
                  <span className="text-foreground-muted">Total Budget</span>
                  <span className="font-mono font-semibold text-foreground">
                    {formatCurrency(budgetTotal, currency)}
                  </span>
                </div>
                <div className="flex items-center justify-between border-b border-border/70 pb-2">
                  <span className="text-foreground-muted">Per Person</span>
                  <span className="font-mono font-medium text-foreground">
                    {formatCurrency(perPersonBudget, currency)}
                  </span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-foreground-muted">Daily Pace</span>
                  <span className="font-medium capitalize text-foreground">
                    {pace} · {budgetTier}
                  </span>
                </div>
              </div>

              {backendPromptNotice && (
                <div
                  role="status"
                  className="rounded-2xl border border-amber/35 bg-amber/10 p-3.5 text-xs space-y-3"
                >
                  <div className="flex items-start gap-2">
                    <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-amber" />
                    <p className="leading-relaxed text-foreground">
                      {backendPromptNotice}
                    </p>
                  </div>
                  <div className="flex flex-col gap-2">
                    <Button
                      type="button"
                      variant="secondary"
                      size="sm"
                      onClick={() => handleCreateLocalTrip("sample")}
                      leftIcon={<Compass className="h-3.5 w-3.5" />}
                    >
                      Open Sample Template Itinerary
                    </Button>
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() => handleCreateLocalTrip("draft")}
                      leftIcon={<FilePlus2 className="h-3.5 w-3.5" />}
                    >
                      Start Blank Manual Draft
                    </Button>
                  </div>
                </div>
              )}

              <div className="space-y-2.5 pt-1">
                <Button
                  type="submit"
                  variant="primary"
                  size="lg"
                  loading={submitting}
                  className="w-full"
                  leftIcon={<Sparkles className="h-4 w-4 text-amber" />}
                  rightIcon={<ArrowRight className="h-4 w-4" />}
                >
                  Generate via FastAPI
                </Button>

                <Button
                  type="button"
                  variant="outline"
                  size="md"
                  className="w-full"
                  onClick={() => handleCreateLocalTrip("draft")}
                  leftIcon={<FilePlus2 className="h-4 w-4" />}
                >
                  Save as Manual Draft
                </Button>
              </div>
            </div>
          </Card>
        </aside>
      </form>
    </div>
  );
}

export default function TripPlannerPage() {
  return (
    <AppShell>
      <Suspense
        fallback={
          <div className="space-y-6">
            <Skeleton className="h-16 w-72" />
            <div className="grid grid-cols-1 gap-8 lg:grid-cols-12">
              <div className="space-y-6 lg:col-span-8">
                <Skeleton className="h-64 w-full rounded-2xl" />
                <Skeleton className="h-64 w-full rounded-2xl" />
              </div>
              <div className="lg:col-span-4">
                <Skeleton className="h-96 w-full rounded-2xl" />
              </div>
            </div>
          </div>
        }
      >
        <TripPlannerInner />
      </Suspense>
    </AppShell>
  );
}
