"use client";

import React, { use, useMemo, useState } from "react";
import Link from "next/link";
import {
  AlertCircle,
  ArrowDown,
  ArrowLeft,
  ArrowUp,
  BedDouble,
  Calendar,
  Car,
  CheckCircle2,
  Clock,
  Compass,
  Download,
  Edit3,
  Footprints,
  Landmark,
  MapPin,
  Navigation,
  Plane,
  Plus,
  Printer,
  RefreshCw,
  Share2,
  Ship,
  ShoppingBag,
  Sparkles,
  Trash2,
  Train,
  Trees,
  Utensils,
  Wallet,
} from "lucide-react";
import { AppShell } from "@/components/layout/AppShell";
import { ActivityModal } from "@/components/trips/ActivityModal";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { DestinationArtwork } from "@/components/ui/DestinationArtwork";
import { Input, Select, Textarea } from "@/components/ui/Input";
import { Modal } from "@/components/ui/Modal";
import { ItinerarySkeleton } from "@/components/ui/Skeleton";
import { EmptyState, ErrorState } from "@/components/ui/StateViews";
import { useRoamWise } from "@/context/RoamWiseProvider";
import { ApiError, tripService } from "@/lib/api";
import {
  formatCurrency,
  formatDateRange,
  formatDuration,
  formatShortDate,
  getDayTotalCost,
  getTripTotalCost,
} from "@/lib/format";
import type {
  ActivityCategory,
  ActivityItem,
  TransitMode,
  TripStatus,
} from "@/types/travel";

const CATEGORY_META: Record<
  ActivityCategory,
  { label: string; icon: React.ComponentType<{ className?: string }>; tone: "accent" | "amber" | "coral" | "emerald" | "neutral" | "slate" }
> = {
  sightseeing: { label: "Sightseeing", icon: Compass, tone: "accent" },
  dining: { label: "Dining", icon: Utensils, tone: "amber" },
  culture: { label: "Culture", icon: Landmark, tone: "slate" },
  nature: { label: "Nature", icon: Trees, tone: "emerald" },
  stay: { label: "Stay", icon: BedDouble, tone: "neutral" },
  transit: { label: "Transit", icon: Train, tone: "neutral" },
  wellness: { label: "Wellness", icon: Sparkles, tone: "accent" },
  shopping: { label: "Craft & Shops", icon: ShoppingBag, tone: "coral" },
};

const TRANSIT_ICONS: Record<
  TransitMode,
  React.ComponentType<{ className?: string }>
> = {
  walk: Footprints,
  metro: Train,
  train: Train,
  taxi: Car,
  ferry: Ship,
  flight: Plane,
};

const REPLAN_CHIPS = [
  "Shift afternoon activities indoors due to rain",
  "Reduce total dining spend by 20%",
  "Start mornings after 09:30 for a slower pace",
];

export default function TripDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = use(params);
  const { isHydrated, isLoadingTrips, getTripById, updateTrip, pushToast } =
    useRoamWise();

  const trip = getTripById(id);

  const [selectedDay, setSelectedDay] = useState<number | "all">(1);

  // Activity modal state
  const [activityModalOpen, setActivityModalOpen] = useState(false);
  const [modalDayNumber, setModalDayNumber] = useState<number>(1);
  const [editingActivity, setEditingActivity] = useState<ActivityItem | null>(
    null
  );

  // Trip Meta modal state
  const [metaModalOpen, setMetaModalOpen] = useState(false);
  const [editTitle, setEditTitle] = useState("");
  const [editStatus, setEditStatus] = useState<TripStatus>("planning");
  const [editBudget, setEditBudget] = useState(1000);
  const [editNotes, setEditNotes] = useState("");

  // Replan state
  const [replanInstruction, setReplanInstruction] = useState("");
  const [replanScope, setReplanScope] = useState<"day" | "trip">("day");
  const [preserveBooked, setPreserveBooked] = useState(true);
  const [replanning, setReplanning] = useState(false);
  const [replanNotice, setReplanNotice] = useState<string | null>(null);

  const visibleDays = useMemo(() => {
    if (!trip) return [];
    if (selectedDay === "all") return trip.days;
    const match = trip.days.find((d) => d.dayNumber === selectedDay);
    return match ? [match] : trip.days.slice(0, 1);
  }, [trip, selectedDay]);

  const costBreakdown = useMemo(() => {
    if (!trip) {
      return {
        totalPlanned: 0,
        stay: 0,
        dining: 0,
        activities: 0,
        transit: 0,
      };
    }
    let stay = 0;
    let dining = 0;
    let activities = 0;
    let transit = 0;
    for (const day of trip.days) {
      for (const act of day.activities) {
        if (act.category === "stay") stay += act.cost;
        else if (act.category === "dining") dining += act.cost;
        else if (act.category === "transit") transit += act.cost;
        else activities += act.cost;
      }
    }
    return {
      totalPlanned: stay + dining + activities + transit,
      stay,
      dining,
      activities,
      transit,
    };
  }, [trip]);

  const routeMetrics = useMemo(() => {
    let stops = 0;
    let activityMins = 0;
    let transitMins = 0;
    for (const day of visibleDays) {
      stops += day.activities.length;
      for (const act of day.activities) {
        activityMins += act.durationMinutes;
        if (act.transitToNext) {
          transitMins += act.transitToNext.durationMinutes;
        }
      }
    }
    return { stops, activityMins, transitMins };
  }, [visibleDays]);

  if (!isHydrated || isLoadingTrips) {
    return (
      <AppShell>
        <ItinerarySkeleton />
      </AppShell>
    );
  }

  if (!trip) {
    return (
      <AppShell>
        <ErrorState
          title="Itinerary not found"
          message={`We could not locate a trip with ID "${id}". It may have been deleted from your workspace.`}
          action={
            <div className="flex gap-2.5">
              <Link href="/dashboard">
                <Button variant="primary">Back to Dashboard</Button>
              </Link>
              <Link href="/planner">
                <Button variant="outline">Plan New Trip</Button>
              </Link>
            </div>
          }
        />
      </AppShell>
    );
  }

  const totalCost = getTripTotalCost(trip);
  const remainingBudget = trip.budgetTotal - totalCost;
  const budgetRatio =
    trip.budgetTotal > 0
      ? Math.min(100, Math.round((totalCost / trip.budgetTotal) * 100))
      : 0;

  const openMetaEditor = () => {
    setEditTitle(trip.title);
    setEditStatus(trip.status);
    setEditBudget(trip.budgetTotal);
    setEditNotes(trip.notes ?? "");
    setMetaModalOpen(true);
  };

  const saveMetaEdits = (e: React.FormEvent) => {
    e.preventDefault();
    updateTrip(trip.id, (prev) => ({
      ...prev,
      title: editTitle.trim() || prev.title,
      status: editStatus,
      budgetTotal: Math.max(0, Number(editBudget) || prev.budgetTotal),
      notes: editNotes.trim() || undefined,
    }));
    setMetaModalOpen(false);
    pushToast({
      variant: "success",
      title: "Trip details updated",
    });
  };

  const openAddActivity = (dayNum: number) => {
    setModalDayNumber(dayNum);
    setEditingActivity(null);
    setActivityModalOpen(true);
  };

  const openEditActivity = (dayNum: number, activity: ActivityItem) => {
    setModalDayNumber(dayNum);
    setEditingActivity(activity);
    setActivityModalOpen(true);
  };

  const handleSaveActivity = (saved: ActivityItem) => {
    updateTrip(trip.id, (prev) => ({
      ...prev,
      days: prev.days.map((day) => {
        if (day.dayNumber !== modalDayNumber) return day;
        const exists = day.activities.some((a) => a.id === saved.id);
        const nextActivities = exists
          ? day.activities.map((a) => (a.id === saved.id ? saved : a))
          : [...day.activities, saved].sort((a, b) =>
              a.time.localeCompare(b.time)
            );
        return { ...day, activities: nextActivities };
      }),
    }));
    pushToast({
      variant: "success",
      title: editingActivity ? "Activity updated" : "Activity added",
      description: `${saved.title} (${saved.time})`,
    });
  };

  const handleToggleBooked = (dayNumber: number, activityId: string) => {
    updateTrip(trip.id, (prev) => ({
      ...prev,
      days: prev.days.map((day) => {
        if (day.dayNumber !== dayNumber) return day;
        return {
          ...day,
          activities: day.activities.map((act) =>
            act.id === activityId ? { ...act, booked: !act.booked } : act
          ),
        };
      }),
    }));
  };

  const handleMoveActivity = (
    dayNumber: number,
    index: number,
    direction: -1 | 1
  ) => {
    updateTrip(trip.id, (prev) => ({
      ...prev,
      days: prev.days.map((day) => {
        if (day.dayNumber !== dayNumber) return day;
        const target = index + direction;
        if (target < 0 || target >= day.activities.length) return day;
        const copy = [...day.activities];
        const [moved] = copy.splice(index, 1);
        copy.splice(target, 0, moved);
        return { ...day, activities: copy };
      }),
    }));
  };

  const handleMoveToAnotherDay = (
    fromDayNumber: number,
    activity: ActivityItem,
    toDayNumber: number
  ) => {
    if (fromDayNumber === toDayNumber) return;
    updateTrip(trip.id, (prev) => ({
      ...prev,
      days: prev.days.map((day) => {
        if (day.dayNumber === fromDayNumber) {
          return {
            ...day,
            activities: day.activities.filter((a) => a.id !== activity.id),
          };
        }
        if (day.dayNumber === toDayNumber) {
          return {
            ...day,
            activities: [...day.activities, activity].sort((a, b) =>
              a.time.localeCompare(b.time)
            ),
          };
        }
        return day;
      }),
    }));
    pushToast({
      variant: "info",
      title: `Moved to Day ${toDayNumber}`,
      description: activity.title,
    });
  };

  const handleDeleteActivity = (dayNumber: number, activity: ActivityItem) => {
    updateTrip(trip.id, (prev) => ({
      ...prev,
      days: prev.days.map((day) => {
        if (day.dayNumber !== dayNumber) return day;
        return {
          ...day,
          activities: day.activities.filter((a) => a.id !== activity.id),
        };
      }),
    }));
    pushToast({
      variant: "info",
      title: "Stop removed",
      description: `Removed "${activity.title}" from Day ${dayNumber}.`,
    });
  };

  const handleExportJson = () => {
    const blob = new Blob([JSON.stringify(trip, null, 2)], {
      type: "application/json",
    });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `${trip.destination.toLowerCase().replace(/\s+/g, "-")}-itinerary.json`;
    link.click();
    URL.revokeObjectURL(url);
    pushToast({
      variant: "success",
      title: "Itinerary exported",
      description: "Downloaded JSON route & cost ledger.",
    });
  };

  const handleCopyShareLink = async () => {
    try {
      await navigator.clipboard.writeText(window.location.href);
      pushToast({
        variant: "success",
        title: "Link copied",
        description: "Itinerary URL copied to clipboard.",
      });
    } catch {
      pushToast({
        variant: "info",
        title: "Share URL ready",
        description: window.location.href,
      });
    }
  };

  const handleReplanSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setReplanNotice(null);
    if (!replanInstruction.trim()) {
      setReplanNotice("Enter a replanning instruction first.");
      return;
    }

    setReplanning(true);
    try {
      const updated = await tripService.replanItinerary(trip.id, {
        dayNumber:
          replanScope === "day" && typeof selectedDay === "number"
            ? selectedDay
            : undefined,
        instruction: replanInstruction.trim(),
        preserveBooked,
      });
      updateTrip(trip.id, () => updated);
      setReplanInstruction("");
      pushToast({
        variant: "success",
        title: "Itinerary replanned",
        description: "Synced updated schedule from FastAPI.",
      });
    } catch (error) {
      if (
        error instanceof ApiError &&
        (error.isNetworkError || error.isNotImplemented)
      ) {
        setReplanNotice(
          error.isNotImplemented
            ? `FastAPI endpoint POST /api/trips/${trip.id}/replan is not implemented yet. RoamWise will not fake an AI replan—use the inline Move, Edit, or Add Stop controls to adjust this route manually.`
            : "FastAPI backend is offline. Start your backend server to run automated replanning, or adjust activities directly inline."
        );
      } else {
        setReplanNotice(
          error instanceof Error ? error.message : "Replanning request failed."
        );
      }
    } finally {
      setReplanning(false);
    }
  };

  return (
    <AppShell>
      <div className="space-y-6">
        {/* Back Breadcrumb */}
        <div className="no-print flex flex-wrap items-center justify-between gap-3">
          <Link
            href="/dashboard"
            className="inline-flex items-center gap-2 text-xs font-semibold text-foreground-muted transition hover:text-foreground"
          >
            <ArrowLeft className="h-4 w-4" />
            Back to Dashboard
          </Link>

          <div className="grid grid-cols-2 gap-2 sm:flex sm:flex-wrap sm:items-center">
            <Button
              variant="outline"
              size="sm"
              onClick={openMetaEditor}
              leftIcon={<Edit3 className="h-3.5 w-3.5" />}
            >
              Edit Trip
            </Button>
            <Button
              variant="outline"
              size="sm"
              onClick={() => void handleCopyShareLink()}
              leftIcon={<Share2 className="h-3.5 w-3.5" />}
            >
              Share
            </Button>
            <Button
              variant="outline"
              size="sm"
              onClick={handleExportJson}
              leftIcon={<Download className="h-3.5 w-3.5" />}
            >
              Export
            </Button>
            <Button
              variant="outline"
              size="sm"
              onClick={() => window.print()}
              leftIcon={<Printer className="h-3.5 w-3.5" />}
            >
              Print
            </Button>
          </div>
        </div>

        {/* Hero Banner */}
        <div className="overflow-hidden rounded-3xl border border-border bg-surface shadow-sm">
          <div className="relative h-48 sm:h-56">
            <DestinationArtwork
              slug={trip.coverSlug}
              alt={trip.title}
              className="h-full w-full"
            />
            <div
              aria-hidden="true"
              className="absolute inset-0 bg-gradient-to-t from-black/75 via-black/30 to-transparent"
            />
            <div className="absolute inset-x-0 bottom-0 flex flex-col justify-between gap-4 p-6 text-white sm:flex-row sm:items-end">
              <div className="space-y-2">
                <div className="flex flex-wrap items-center gap-2">
                  <Badge className="border-white/25 bg-white/15 text-white backdrop-blur-xs capitalize">
                    {trip.status}
                  </Badge>
                  <Badge className="border-white/20 bg-black/35 font-mono text-white/90 uppercase">
                    {trip.source}
                  </Badge>
                  <span className="font-mono text-xs text-white/80">
                    {trip.days.length} Days ·{" "}
                    {trip.travelersAdults + trip.travelersChildren} Travelers
                  </span>
                </div>
                <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">
                  {trip.title}
                </h1>
                <div className="flex flex-wrap items-center gap-4 text-xs text-white/85">
                  <span className="inline-flex items-center gap-1.5">
                    <MapPin className="h-3.5 w-3.5 text-amber" />
                    {trip.destination}, {trip.country}
                  </span>
                  <span className="inline-flex items-center gap-1.5 font-mono">
                    <Calendar className="h-3.5 w-3.5 text-amber" />
                    {formatDateRange(trip.startDate, trip.endDate)}
                  </span>
                </div>
              </div>

              <div className="rounded-2xl border border-white/15 bg-black/35 px-4 py-3 backdrop-blur-md">
                <p className="text-[10px] font-semibold uppercase tracking-wider text-white/75">
                  Planned Spend vs Budget
                </p>
                <p className="mt-1 font-mono text-lg font-bold">
                  {formatCurrency(totalCost, trip.currency)}{" "}
                  <span className="text-xs font-normal text-white/70">
                    / {formatCurrency(trip.budgetTotal, trip.currency)}
                  </span>
                </p>
              </div>
            </div>
          </div>

          {trip.notes && (
            <div className="border-t border-border bg-surface-muted/45 px-6 py-3 text-xs text-foreground-muted">
              <strong className="font-semibold text-foreground">
                Trip Brief:
              </strong>{" "}
              {trip.notes}
            </div>
          )}
        </div>

        {/* Main Workspace Grid */}
        <div className="grid grid-cols-1 gap-8 lg:grid-cols-12 lg:items-start">
          {/* Left Column: Day Tabs & Timeline */}
          <div className="space-y-6 lg:col-span-8">
            {/* Day Selector */}
            <div className="no-print flex items-center gap-2 overflow-x-auto pb-1">
              <button
                type="button"
                onClick={() => setSelectedDay("all")}
                className={`shrink-0 rounded-xl px-4 py-2 text-xs font-semibold transition cursor-pointer ${
                  selectedDay === "all"
                    ? "bg-foreground text-white"
                    : "border border-border bg-surface text-foreground-muted hover:text-foreground"
                }`}
              >
                All Days ({trip.days.length})
              </button>
              {trip.days.map((day) => {
                const active = selectedDay === day.dayNumber;
                return (
                  <button
                    key={day.dayNumber}
                    type="button"
                    onClick={() => setSelectedDay(day.dayNumber)}
                    className={`shrink-0 rounded-xl px-4 py-2 text-xs font-semibold transition cursor-pointer ${
                      active
                        ? "bg-accent text-white shadow-xs"
                        : "border border-border bg-surface text-foreground-muted hover:text-foreground"
                    }`}
                  >
                    Day {day.dayNumber} ·{" "}
                    <span className="font-mono opacity-85">
                      {formatCurrency(getDayTotalCost(day), trip.currency)}
                    </span>
                  </button>
                );
              })}
            </div>

            {/* Days Content */}
            <div className="space-y-8">
              {visibleDays.map((day) => {
                const dayCost = getDayTotalCost(day);
                return (
                  <section key={day.dayNumber} className="space-y-4">
                    {/* Day Header */}
                    <div className="flex flex-col justify-between gap-3 rounded-2xl border border-border bg-surface p-5 sm:flex-row sm:items-center">
                      <div>
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-mono text-xs font-bold uppercase tracking-wider text-accent">
                            Day {day.dayNumber} · {formatShortDate(day.date)}
                          </span>
                          {day.weatherSummary && (
                            <Badge tone="neutral">{day.weatherSummary}</Badge>
                          )}
                        </div>
                        <h2 className="mt-1 text-xl font-bold tracking-tight text-foreground">
                          {day.theme}
                        </h2>
                        <p className="text-xs text-foreground-muted">
                          Primary zone: {day.neighborhood} · Day spend:{" "}
                          <span className="font-mono font-semibold text-foreground">
                            {formatCurrency(dayCost, trip.currency)}
                          </span>
                        </p>
                      </div>

                      <Button
                        variant="secondary"
                        size="sm"
                        onClick={() => openAddActivity(day.dayNumber)}
                        leftIcon={<Plus className="h-3.5 w-3.5" />}
                        className="no-print shrink-0"
                      >
                        Add Activity
                      </Button>
                    </div>

                    {/* Activities List */}
                    {day.activities.length === 0 ? (
                      <EmptyState
                        title={`No stops planned for Day ${day.dayNumber}`}
                        description="Add dining reservations, landmarks, or transit legs to build out this day's route and budget."
                        actionLabel="Add First Activity"
                        onAction={() => openAddActivity(day.dayNumber)}
                      />
                    ) : (
                      <div className="space-y-3">
                        {day.activities.map((act, index) => {
                          const cat = CATEGORY_META[act.category];
                          const CatIcon = cat.icon;
                          const TransitIcon = act.transitToNext
                            ? TRANSIT_ICONS[act.transitToNext.mode]
                            : Navigation;
                          const isLast = index === day.activities.length - 1;

                          return (
                            <div key={act.id} className="space-y-2">
                              <Card className="p-4 sm:p-5">
                                <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-start">
                                  {/* Time & Core Info */}
                                  <div className="flex items-start gap-3.5">
                                    <div className="flex flex-col items-center">
                                      <span className="rounded-xl bg-surface-muted px-2.5 py-1.5 font-mono text-xs font-bold text-foreground">
                                        {act.time}
                                      </span>
                                      <span className="mt-1.5 font-mono text-[10px] text-foreground-muted">
                                        {formatDuration(act.durationMinutes)}
                                      </span>
                                    </div>

                                    <div className="space-y-1.5">
                                      <div className="flex flex-wrap items-center gap-2">
                                        <Badge tone={cat.tone}>
                                          <CatIcon className="h-3 w-3" />
                                          {cat.label}
                                        </Badge>
                                        <button
                                          type="button"
                                          onClick={() =>
                                            handleToggleBooked(
                                              day.dayNumber,
                                              act.id
                                            )
                                          }
                                          className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[11px] font-medium transition cursor-pointer ${
                                            act.booked
                                              ? "border-emerald-500/30 bg-emerald-500/10 text-emerald-700"
                                              : "border-border bg-background text-foreground-muted hover:border-foreground/30"
                                          }`}
                                          title="Toggle booking status"
                                        >
                                          <CheckCircle2 className="h-3 w-3" />
                                          {act.booked ? "Booked" : "Planned"}
                                        </button>
                                      </div>

                                      <h3 className="text-base font-semibold text-foreground">
                                        {act.title}
                                      </h3>

                                      <p className="inline-flex items-center gap-1.5 text-xs text-foreground-muted">
                                        <MapPin className="h-3.5 w-3.5 text-accent" />
                                        {act.location}
                                      </p>

                                      {act.notes && (
                                        <p className="pt-1 text-xs leading-relaxed text-foreground-muted">
                                          {act.notes}
                                        </p>
                                      )}
                                    </div>
                                  </div>

                                  {/* Cost & Edit Controls */}
                                  <div className="flex flex-row items-center justify-between gap-3 border-t border-border/70 pt-3 sm:flex-col sm:items-end sm:border-t-0 sm:pt-0">
                                    <span className="font-mono text-base font-bold text-foreground">
                                      {formatCurrency(act.cost, trip.currency)}
                                    </span>

                                    <div className="no-print flex flex-wrap items-center gap-1">
                                      <button
                                        type="button"
                                        disabled={index === 0}
                                        onClick={() =>
                                          handleMoveActivity(
                                            day.dayNumber,
                                            index,
                                            -1
                                          )
                                        }
                                        aria-label="Move activity up"
                                        className="rounded-lg border border-border p-1.5 text-foreground-muted transition hover:bg-surface-muted hover:text-foreground disabled:opacity-35 cursor-pointer"
                                      >
                                        <ArrowUp className="h-3.5 w-3.5" />
                                      </button>
                                      <button
                                        type="button"
                                        disabled={isLast}
                                        onClick={() =>
                                          handleMoveActivity(
                                            day.dayNumber,
                                            index,
                                            1
                                          )
                                        }
                                        aria-label="Move activity down"
                                        className="rounded-lg border border-border p-1.5 text-foreground-muted transition hover:bg-surface-muted hover:text-foreground disabled:opacity-35 cursor-pointer"
                                      >
                                        <ArrowDown className="h-3.5 w-3.5" />
                                      </button>

                                      {trip.days.length > 1 && (
                                        <select
                                          aria-label={`Move ${act.title} to another day`}
                                          value={day.dayNumber}
                                          onChange={(e) =>
                                            handleMoveToAnotherDay(
                                              day.dayNumber,
                                              act,
                                              Number(e.target.value)
                                            )
                                          }
                                          className="h-7 rounded-lg border border-border bg-background px-1.5 text-[11px] font-medium text-foreground-muted cursor-pointer"
                                        >
                                          {trip.days.map((d) => (
                                            <option
                                              key={d.dayNumber}
                                              value={d.dayNumber}
                                            >
                                              Day {d.dayNumber}
                                            </option>
                                          ))}
                                        </select>
                                      )}

                                      <button
                                        type="button"
                                        onClick={() =>
                                          openEditActivity(day.dayNumber, act)
                                        }
                                        aria-label={`Edit ${act.title}`}
                                        className="rounded-lg border border-border p-1.5 text-foreground-muted transition hover:bg-surface-muted hover:text-foreground cursor-pointer"
                                      >
                                        <Edit3 className="h-3.5 w-3.5" />
                                      </button>
                                      <button
                                        type="button"
                                        onClick={() =>
                                          handleDeleteActivity(
                                            day.dayNumber,
                                            act
                                          )
                                        }
                                        aria-label={`Delete ${act.title}`}
                                        className="rounded-lg border border-border p-1.5 text-foreground-muted transition hover:border-coral/40 hover:text-coral cursor-pointer"
                                      >
                                        <Trash2 className="h-3.5 w-3.5" />
                                      </button>
                                    </div>
                                  </div>
                                </div>
                              </Card>

                              {/* Route & Transit Connector */}
                              {act.transitToNext && !isLast && (
                                <div className="ml-5 flex items-center gap-3 border-l-2 border-dashed border-accent/35 pl-5 py-1.5 text-xs text-foreground-muted">
                                  <span className="inline-flex h-6 w-6 items-center justify-center rounded-full bg-accent/10 text-accent">
                                    <TransitIcon className="h-3.5 w-3.5" />
                                  </span>
                                  <span className="font-semibold capitalize text-foreground">
                                    {act.transitToNext.mode}
                                  </span>
                                  <span className="font-mono text-[11px]">
                                    {act.transitToNext.durationMinutes} min ·{" "}
                                    {act.transitToNext.distanceLabel}
                                  </span>
                                  <span className="hidden sm:inline text-border">
                                    •
                                  </span>
                                  <span className="truncate">
                                    {act.transitToNext.routeHint}
                                  </span>
                                </div>
                              )}
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </section>
                );
              })}
            </div>
          </div>

          {/* Right Sidebar: Cost Ledger, Route Summary, Replan Panel */}
          <aside className="space-y-5 lg:col-span-4 lg:sticky lg:top-24">
            {/* Cost Breakdown Card */}
            <Card className="space-y-4">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <Wallet className="h-4.5 w-4.5 text-accent" />
                  <h2 className="text-base font-semibold text-foreground">
                    Budget Ledger
                  </h2>
                </div>
                <span
                  className={`font-mono text-xs font-semibold ${
                    remainingBudget < 0 ? "text-coral" : "text-emerald-700"
                  }`}
                >
                  {remainingBudget >= 0
                    ? `${formatCurrency(remainingBudget, trip.currency)} left`
                    : `${formatCurrency(Math.abs(remainingBudget), trip.currency)} over`}
                </span>
              </div>

              <div>
                <div className="flex items-baseline justify-between">
                  <span className="font-mono text-2xl font-bold text-foreground">
                    {formatCurrency(costBreakdown.totalPlanned, trip.currency)}
                  </span>
                  <span className="font-mono text-xs text-foreground-muted">
                    Target {formatCurrency(trip.budgetTotal, trip.currency)}
                  </span>
                </div>
                <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-surface-muted">
                  <div
                    className={`h-full rounded-full transition-all ${
                      remainingBudget < 0 ? "bg-coral" : "bg-accent"
                    }`}
                    style={{ width: `${budgetRatio}%` }}
                  />
                </div>
              </div>

              <div className="space-y-2 border-t border-border pt-3 text-xs">
                {[
                  { label: "Lodging & Stays", amount: costBreakdown.stay },
                  { label: "Dining & Cafés", amount: costBreakdown.dining },
                  {
                    label: "Activities & Culture",
                    amount: costBreakdown.activities,
                  },
                  { label: "Transit & Passes", amount: costBreakdown.transit },
                ].map((row) => (
                  <div
                    key={row.label}
                    className="flex items-center justify-between"
                  >
                    <span className="text-foreground-muted">{row.label}</span>
                    <span className="font-mono font-semibold text-foreground">
                      {formatCurrency(row.amount, trip.currency)}
                    </span>
                  </div>
                ))}
              </div>

              {/* Per-day mini bars */}
              <div className="space-y-2 border-t border-border pt-3">
                <p className="text-[11px] font-semibold uppercase tracking-wider text-foreground-muted">
                  Daily Spend Distribution
                </p>
                {trip.days.map((day) => {
                  const dCost = getDayTotalCost(day);
                  const maxDay = Math.max(
                    1,
                    ...trip.days.map((d) => getDayTotalCost(d))
                  );
                  const w = Math.round((dCost / maxDay) * 100);
                  return (
                    <div key={day.dayNumber} className="space-y-1">
                      <div className="flex justify-between text-[11px]">
                        <span className="text-foreground-muted">
                          Day {day.dayNumber}
                        </span>
                        <span className="font-mono font-medium text-foreground">
                          {formatCurrency(dCost, trip.currency)}
                        </span>
                      </div>
                      <div className="h-1.5 w-full overflow-hidden rounded-full bg-surface-muted">
                        <div
                          className="h-full rounded-full bg-amber"
                          style={{ width: `${w}%` }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            </Card>

            {/* Route Metrics Card */}
            <Card className="space-y-3">
              <div className="flex items-center gap-2">
                <Navigation className="h-4.5 w-4.5 text-accent" />
                <h2 className="text-base font-semibold text-foreground">
                  Route & Pacing Summary
                </h2>
              </div>
              <div className="grid grid-cols-3 gap-2 pt-1 text-center">
                <div className="rounded-xl bg-background p-2.5">
                  <p className="font-mono text-lg font-bold text-foreground">
                    {routeMetrics.stops}
                  </p>
                  <p className="text-[10px] uppercase tracking-wider text-foreground-muted">
                    Stops
                  </p>
                </div>
                <div className="rounded-xl bg-background p-2.5">
                  <p className="font-mono text-lg font-bold text-foreground">
                    {formatDuration(routeMetrics.activityMins)}
                  </p>
                  <p className="text-[10px] uppercase tracking-wider text-foreground-muted">
                    On-Site
                  </p>
                </div>
                <div className="rounded-xl bg-background p-2.5">
                  <p className="font-mono text-lg font-bold text-foreground">
                    {formatDuration(routeMetrics.transitMins)}
                  </p>
                  <p className="text-[10px] uppercase tracking-wider text-foreground-muted">
                    Transit
                  </p>
                </div>
              </div>
            </Card>

            {/* Replan Assistant Panel */}
            <Card className="no-print space-y-4">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <RefreshCw className="h-4.5 w-4.5 text-accent" />
                  <h2 className="text-base font-semibold text-foreground">
                    Replan via FastAPI
                  </h2>
                </div>
                <Badge tone="neutral">API Hook</Badge>
              </div>

              <form onSubmit={handleReplanSubmit} className="space-y-3">
                <Select
                  id="replan-scope"
                  label="Target Scope"
                  value={replanScope}
                  onChange={(e) =>
                    setReplanScope(e.target.value as "day" | "trip")
                  }
                >
                  <option value="day">
                    {typeof selectedDay === "number"
                      ? `Selected Day (Day ${selectedDay})`
                      : "Day 1"}
                  </option>
                  <option value="trip">Entire Itinerary</option>
                </Select>

                <Textarea
                  id="replan-instruction"
                  label="Replanning Instruction"
                  placeholder="e.g., Swap afternoon outdoor trail for indoor museums due to forecast rain..."
                  value={replanInstruction}
                  onChange={(e) => setReplanInstruction(e.target.value)}
                />

                <div className="flex flex-wrap gap-1.5">
                  {REPLAN_CHIPS.map((chip) => (
                    <button
                      key={chip}
                      type="button"
                      onClick={() => setReplanInstruction(chip)}
                      className="rounded-lg border border-border bg-background px-2.5 py-1 text-[11px] text-foreground-muted transition hover:border-accent/40 hover:text-accent cursor-pointer"
                    >
                      {chip}
                    </button>
                  ))}
                </div>

                <label className="inline-flex items-center gap-2 text-xs text-foreground-muted cursor-pointer">
                  <input
                    type="checkbox"
                    checked={preserveBooked}
                    onChange={(e) => setPreserveBooked(e.target.checked)}
                    className="h-4 w-4 rounded border-border accent-accent"
                  />
                  Preserve stops marked as Booked
                </label>

                {replanNotice && (
                  <div className="flex items-start gap-2 rounded-xl border border-amber/35 bg-amber/10 p-3 text-xs text-foreground">
                    <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-amber" />
                    <p className="leading-relaxed">{replanNotice}</p>
                  </div>
                )}

                <Button
                  type="submit"
                  variant="primary"
                  size="md"
                  loading={replanning}
                  className="w-full"
                  leftIcon={<Clock className="h-4 w-4" />}
                >
                  Send Replan Request
                </Button>
              </form>
            </Card>
          </aside>
        </div>
      </div>

      {/* Add / Edit Activity Modal */}
      <ActivityModal
        open={activityModalOpen}
        onClose={() => setActivityModalOpen(false)}
        initialActivity={editingActivity}
        currency={trip.currency}
        onSave={handleSaveActivity}
      />

      {/* Edit Trip Meta Modal */}
      <Modal
        open={metaModalOpen}
        onClose={() => setMetaModalOpen(false)}
        title="Edit Trip Details"
        description="Update trip title, status, total budget target, and brief notes."
      >
        <form onSubmit={saveMetaEdits} className="space-y-4">
          <Input
            id="edit-trip-title"
            label="Trip Title"
            value={editTitle}
            onChange={(e) => setEditTitle(e.target.value)}
          />
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <Select
              id="edit-trip-status"
              label="Status"
              value={editStatus}
              onChange={(e) => setEditStatus(e.target.value as TripStatus)}
            >
              <option value="planning">Planning</option>
              <option value="upcoming">Upcoming</option>
              <option value="completed">Completed</option>
            </Select>
            <Input
              id="edit-trip-budget"
              label={`Budget Target (${trip.currency})`}
              type="number"
              min={100}
              value={editBudget}
              onChange={(e) => setEditBudget(Number(e.target.value))}
            />
          </div>
          <Textarea
            id="edit-trip-notes"
            label="Trip Brief & Notes"
            value={editNotes}
            onChange={(e) => setEditNotes(e.target.value)}
          />
          <div className="flex justify-end gap-2.5 pt-2">
            <Button variant="outline" onClick={() => setMetaModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" variant="primary">
              Save Trip
            </Button>
          </div>
        </form>
      </Modal>
    </AppShell>
  );
}
