"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import {
  ArrowLeft,
  CalendarDays,
  Lightbulb,
  MapPin,
  Printer,
  RefreshCw,
  Sparkles,
  Users,
  Wand2,
} from "lucide-react";
import { RequireAuth } from "@/components/auth/RequireAuth";
import { AppShell } from "@/components/layout/AppShell";
import { AlertBox } from "@/components/ui/AlertBox";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { DestinationArtwork } from "@/components/ui/DestinationArtwork";
import { Textarea } from "@/components/ui/Input";
import { Modal } from "@/components/ui/Modal";
import { ItinerarySkeleton } from "@/components/ui/Skeleton";
import { ErrorState } from "@/components/ui/StateViews";
import { useRoamWise } from "@/context/RoamWiseProvider";
import { describeError } from "@/lib/api";
import { artworkSlugFor } from "@/lib/destinations";
import { formatDate, formatPKR, formatShortDate, toNumber } from "@/lib/format";
import { plannerService } from "@/lib/services";
import { useApi } from "@/lib/useApi";

const BUDGET_LABELS = [
  ["accommodation_pkr", "Stays"],
  ["transport_pkr", "Transport"],
  ["food_pkr", "Food"],
  ["activities_pkr", "Activities"],
  ["other_pkr", "Other"],
] as const;

function ItineraryStudio() {
  const { id } = useParams<{ id: string }>();
  const planId = Number(id);
  const { pushToast } = useRoamWise();
  const plan = useApi(Number.isInteger(planId) ? `plan-${planId}` : null, () =>
    plannerService.get(planId)
  );
  const [dayIdx, setDayIdx] = useState(0);
  const [adjustOpen, setAdjustOpen] = useState(false);
  const [instructions, setInstructions] = useState("");
  const [instructionsError, setInstructionsError] = useState<string | null>(null);
  const [busy, setBusy] = useState<"adjust" | "regenerate" | null>(null);
  const [error, setError] = useState<string | null>(null);

  if (plan.loading) return <ItinerarySkeleton />;
  if (plan.error || !plan.data) {
    return (
      <ErrorState
        title="Plan unavailable"
        message={plan.error ?? "This plan could not be loaded."}
        onRetry={plan.reload}
        action={
          <Link href="/trips">
            <Button variant="outline" size="sm">My plans</Button>
          </Link>
        }
      />
    );
  }

  const record = plan.data;
  const it = record.itinerary;
  const day = it.daily_itinerary[dayIdx] ?? it.daily_itinerary[0];
  const total = toNumber(it.estimated_total_pkr);
  const budget = toNumber(record.request.budget_pkr);

  const adjust = async () => {
    if (!instructions.trim()) {
      setInstructionsError("Describe what you'd like to change.");
      return;
    }
    if (instructions.length > 1500) {
      setInstructionsError("Keep instructions under 1500 characters.");
      return;
    }
    setBusy("adjust");
    setError(null);
    try {
      const updated = await plannerService.modify(record.id, { instructions: instructions.trim() });
      plan.setData(updated);
      setDayIdx(0);
      setAdjustOpen(false);
      setInstructions("");
      pushToast({ variant: "success", title: "Itinerary updated" });
    } catch (err) {
      setInstructionsError(describeError(err));
    } finally {
      setBusy(null);
    }
  };

  const regenerate = async () => {
    setBusy("regenerate");
    setError(null);
    try {
      const updated = await plannerService.regenerate(record.id);
      plan.setData(updated);
      setDayIdx(0);
      pushToast({ variant: "success", title: "Fresh itinerary generated" });
    } catch (err) {
      setError(describeError(err));
    } finally {
      setBusy(null);
    }
  };

  return (
    <div className="space-y-6">
      <div className="no-print flex flex-wrap items-center justify-between gap-3">
        <Link
          href="/trips"
          className="inline-flex items-center gap-2 text-xs font-semibold text-foreground-muted transition hover:text-foreground"
        >
          <ArrowLeft className="h-4 w-4" />
          My plans
        </Link>
        <div className="flex flex-wrap gap-2">
          <Button variant="outline" size="sm" leftIcon={<Printer className="h-3.5 w-3.5" />} onClick={() => window.print()}>
            Print
          </Button>
          <Button
            variant="outline"
            size="sm"
            loading={busy === "regenerate"}
            disabled={busy !== null}
            leftIcon={<RefreshCw className="h-3.5 w-3.5" />}
            onClick={regenerate}
          >
            Regenerate
          </Button>
          <Button
            variant="secondary"
            size="sm"
            disabled={busy !== null}
            leftIcon={<Wand2 className="h-3.5 w-3.5" />}
            onClick={() => {
              setInstructionsError(null);
              setAdjustOpen(true);
            }}
          >
            Ask AI to adjust
          </Button>
        </div>
      </div>

      {error && <AlertBox title="AI planner unavailable">{error}</AlertBox>}

      <div className="relative h-52 overflow-hidden rounded-3xl sm:h-64">
        <DestinationArtwork slug={artworkSlugFor(it.destination)} alt={it.destination} className="h-full w-full" />
        <div className="absolute bottom-5 left-5 right-5 text-white">
          <Badge tone="amber" className="bg-black/40 text-white border-white/20">
            <Sparkles className="h-3 w-3" /> AI itinerary
          </Badge>
          <h1 className="mt-2 text-2xl font-bold tracking-tight sm:text-3xl">{it.title}</h1>
          <div className="mt-2 flex flex-wrap gap-4 text-xs text-white/85">
            <span className="inline-flex items-center gap-1">
              <MapPin className="h-3.5 w-3.5" /> {it.destination}
            </span>
            <span className="inline-flex items-center gap-1">
              <CalendarDays className="h-3.5 w-3.5" /> {formatDate(it.start_date)} · {it.duration_days} days
            </span>
            <span className="inline-flex items-center gap-1">
              <Users className="h-3.5 w-3.5" /> {it.travelers} travelers
            </span>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <div className="space-y-4 lg:col-span-2">
          <div className="no-print flex gap-2 overflow-x-auto pb-1">
            {it.daily_itinerary.map((d, idx) => (
              <button
                key={d.day_number}
                type="button"
                onClick={() => setDayIdx(idx)}
                className={`shrink-0 rounded-xl px-3.5 py-2 text-xs font-medium transition cursor-pointer ${
                  idx === dayIdx
                    ? "bg-foreground text-white"
                    : "bg-surface text-foreground-muted ring-1 ring-border hover:text-foreground"
                }`}
              >
                Day {d.day_number} · {formatShortDate(d.date)}
              </button>
            ))}
          </div>

          <Card>
            <p className="font-mono text-[11px] uppercase tracking-wider text-foreground-muted">
              Day {day.day_number} · {formatShortDate(day.date)}
            </p>
            <h2 className="mt-1 text-lg font-semibold text-foreground">{day.theme}</h2>
            <ol className="mt-4 space-y-3">
              {day.activities.map((act, idx) => (
                <li key={`${act.name}-${idx}`} className="rounded-2xl border border-border/80 bg-background/65 p-4">
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <p className="text-sm font-semibold text-foreground">{act.name}</p>
                      <p className="mt-0.5 inline-flex items-center gap-1 text-xs text-foreground-muted">
                        <MapPin className="h-3 w-3 text-accent" /> {act.location}
                      </p>
                    </div>
                    <span className="shrink-0 rounded-lg bg-surface px-2 py-1 font-mono text-[11px] font-semibold ring-1 ring-border">
                      {toNumber(act.estimated_cost_pkr) > 0 ? formatPKR(act.estimated_cost_pkr) : "Free"}
                    </span>
                  </div>
                  <p className="mt-2 text-sm leading-relaxed text-foreground-muted">{act.description}</p>
                </li>
              ))}
            </ol>
          </Card>

          {/* Print shows every day */}
          <div className="hidden space-y-4 print:block">
            {it.daily_itinerary
              .filter((_, idx) => idx !== dayIdx)
              .map((d) => (
                <Card key={d.day_number}>
                  <h2 className="font-semibold">Day {d.day_number}: {d.theme}</h2>
                  <ul className="mt-2 list-disc pl-5 text-sm">
                    {d.activities.map((a, i) => (
                      <li key={i}>{a.name} — {a.location}</li>
                    ))}
                  </ul>
                </Card>
              ))}
          </div>
        </div>

        <div className="space-y-6">
          <Card className="space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-base font-semibold text-foreground">Estimated budget</h2>
              <span className="text-xs text-foreground-muted">whole group</span>
            </div>
            <p className="font-mono text-2xl font-semibold">{formatPKR(total)}</p>
            <div className="h-2 overflow-hidden rounded-full bg-surface-muted">
              <div
                className="h-full rounded-full bg-accent"
                style={{ width: `${budget > 0 ? Math.min(100, (total / budget) * 100) : 0}%` }}
              />
            </div>
            <p className="text-xs text-foreground-muted">
              {formatPKR(it.estimated_per_traveler_pkr)} per traveler · your budget {formatPKR(budget)}
            </p>
            <dl className="space-y-1.5 border-t border-border pt-3 text-sm">
              {BUDGET_LABELS.map(([key, label]) => (
                <div key={key} className="flex justify-between">
                  <dt className="text-foreground-muted">{label}</dt>
                  <dd className="font-mono">{formatPKR(it.estimated_budget[key])}</dd>
                </div>
              ))}
            </dl>
          </Card>

          <Card className="space-y-3">
            <h2 className="inline-flex items-center gap-2 text-base font-semibold text-foreground">
              <Lightbulb className="h-4 w-4 text-amber" /> Travel tips
            </h2>
            <ul className="space-y-2 text-sm text-foreground-muted">
              {it.travel_tips.map((tip) => (
                <li key={tip} className="flex gap-2">
                  <span className="mt-2 h-1 w-1 shrink-0 rounded-full bg-accent" />
                  {tip}
                </li>
              ))}
            </ul>
          </Card>

          <Card className="space-y-3">
            <h2 className="text-base font-semibold text-foreground">Recommended destinations</h2>
            {it.destination_recommendations.map((rec) => (
              <div key={rec.name} className="rounded-xl bg-surface-muted/70 p-3">
                <p className="text-sm font-semibold text-foreground">{rec.name}</p>
                <p className="mt-0.5 text-xs leading-relaxed text-foreground-muted">{rec.overview}</p>
                <div className="mt-2 flex flex-wrap gap-1">
                  {rec.highlights.map((h) => (
                    <span key={h} className="rounded-md bg-surface px-1.5 py-0.5 text-[10px] text-foreground-muted ring-1 ring-border">
                      {h}
                    </span>
                  ))}
                </div>
              </div>
            ))}
            <Link
              href={`/tours?search=${encodeURIComponent(it.destination.split(" ")[0])}`}
              className="block text-xs font-semibold text-accent hover:underline"
            >
              Find bookable tours to {it.destination} →
            </Link>
          </Card>
        </div>
      </div>

      <Modal
        open={adjustOpen}
        onClose={() => busy === null && setAdjustOpen(false)}
        title="Ask AI to adjust this plan"
        description="Your dates, budget and travelers stay the same unless you mention them."
      >
        <div className="space-y-4">
          <Textarea
            id="adjust-instructions"
            label="What should change?"
            placeholder="e.g. Add a rest day, swap the long drive on day 3, more food experiences"
            maxLength={1500}
            value={instructions}
            onChange={(e) => {
              setInstructions(e.target.value);
              setInstructionsError(null);
            }}
            error={instructionsError ?? undefined}
          />
          <div className="flex justify-end gap-2">
            <Button variant="ghost" disabled={busy !== null} onClick={() => setAdjustOpen(false)}>
              Cancel
            </Button>
            <Button variant="secondary" loading={busy === "adjust"} onClick={adjust}>
              Update itinerary
            </Button>
          </div>
        </div>
      </Modal>
    </div>
  );
}

export default function TripPage() {
  return (
    <AppShell>
      <RequireAuth role="customer">
        <ItineraryStudio />
      </RequireAuth>
    </AppShell>
  );
}
