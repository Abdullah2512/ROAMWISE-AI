"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowRight,
  Calendar,
  Compass,
  Copy,
  Globe,
  Layers,
  MapPin,
  Plus,
  RefreshCw,
  Search,
  Trash2,
  Users,
  Wallet,
} from "lucide-react";
import { AppShell } from "@/components/layout/AppShell";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { DestinationArtwork } from "@/components/ui/DestinationArtwork";
import { Modal } from "@/components/ui/Modal";
import { DashboardSkeleton } from "@/components/ui/Skeleton";
import {
  BackendStatusBanner,
  EmptyState,
  ErrorState,
} from "@/components/ui/StateViews";
import { useRoamWise } from "@/context/RoamWiseProvider";
import { POPULAR_DESTINATIONS } from "@/data/sample-data";
import {
  formatCurrency,
  formatDateRange,
  getTripActivityCount,
  getTripTotalCost,
} from "@/lib/format";
import type { Trip, TripStatus } from "@/types/travel";

const STATUS_FILTERS: { label: string; value: "all" | TripStatus }[] = [
  { label: "All Trips", value: "all" },
  { label: "Upcoming", value: "upcoming" },
  { label: "Planning", value: "planning" },
  { label: "Completed", value: "completed" },
];

const STATUS_BADGE_TONE: Record<TripStatus, "accent" | "amber" | "emerald"> = {
  upcoming: "accent",
  planning: "amber",
  completed: "emerald",
};

export default function DashboardPage() {
  const router = useRouter();
  const {
    user,
    trips,
    isHydrated,
    isLoadingTrips,
    tripsError,
    refreshTrips,
    deleteTrip,
    duplicateTrip,
    resetSampleData,
    pushToast,
  } = useRoamWise();

  const [statusFilter, setStatusFilter] = useState<"all" | TripStatus>("all");
  const [searchQuery, setSearchQuery] = useState("");
  const [sortBy, setSortBy] = useState<"updated" | "date" | "budget">("updated");
  const [tripToDelete, setTripToDelete] = useState<Trip | null>(null);

  const stats = useMemo(() => {
    const destinations = new Set(trips.map((t) => t.destination).filter(Boolean));
    const upcomingCount = trips.filter((t) => t.status === "upcoming").length;
    const totalBudget = trips.reduce((sum, t) => sum + t.budgetTotal, 0);
    const totalPlanned = trips.reduce((sum, t) => sum + getTripTotalCost(t), 0);
    const totalDays = trips.reduce((sum, t) => sum + t.days.length, 0);
    return {
      totalTrips: trips.length,
      upcomingCount,
      destinationsCount: destinations.size,
      totalBudget,
      totalPlanned,
      totalDays,
    };
  }, [trips]);

  const filteredTrips = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();
    return trips
      .filter((trip) => {
        if (statusFilter !== "all" && trip.status !== statusFilter) {
          return false;
        }
        if (!query) return true;
        return (
          trip.title.toLowerCase().includes(query) ||
          trip.destination.toLowerCase().includes(query) ||
          trip.country.toLowerCase().includes(query) ||
          trip.interests.some((i) => i.toLowerCase().includes(query))
        );
      })
      .sort((a, b) => {
        if (sortBy === "date") {
          return a.startDate.localeCompare(b.startDate);
        }
        if (sortBy === "budget") {
          return b.budgetTotal - a.budgetTotal;
        }
        return b.updatedAt.localeCompare(a.updatedAt);
      });
  }, [trips, statusFilter, searchQuery, sortBy]);

  const handleDuplicate = (trip: Trip) => {
    const copy = duplicateTrip(trip.id);
    if (copy) {
      pushToast({
        variant: "success",
        title: "Trip duplicated",
        description: `Created "${copy.title}" in planning mode.`,
      });
    }
  };

  const confirmDelete = () => {
    if (!tripToDelete) return;
    const title = tripToDelete.title;
    deleteTrip(tripToDelete.id);
    setTripToDelete(null);
    pushToast({
      variant: "info",
      title: "Trip removed",
      description: `"${title}" was deleted from your workspace.`,
    });
  };

  return (
    <AppShell>
      <div className="space-y-8">
        {/* Top Header */}
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
          <div className="space-y-1">
            <h1 className="text-2xl font-bold tracking-tight text-foreground sm:text-3xl">
              Welcome back,{" "}
              <span className="font-serif font-normal italic">
                {user.fullName.split(" ")[0]}
              </span>
            </h1>
            <p className="text-sm text-foreground-muted">
              Manage your routes, schedules, and budgets.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <Button
              variant="outline"
              size="md"
              onClick={() => void refreshTrips()}
              leftIcon={<RefreshCw className="h-4 w-4" />}
            >
              Sync Trips
            </Button>
            <Link href="/planner">
              <Button
                variant="secondary"
                size="md"
                leftIcon={<Plus className="h-4 w-4" />}
              >
                Plan New Trip
              </Button>
            </Link>
          </div>
        </div>

        <BackendStatusBanner compact />

        {!isHydrated || isLoadingTrips ? (
          <DashboardSkeleton />
        ) : tripsError ? (
          <ErrorState
            title="Unable to load trips"
            message={tripsError}
            onRetry={() => void refreshTrips()}
          />
        ) : (
          <>
            {/* Travel Statistics KPI Cards */}
            <section
              aria-label="Travel statistics"
              className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4"
            >
              <Card padding="sm">
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-semibold uppercase tracking-wider text-foreground-muted">
                    Trips
                  </span>
                  <Compass className="h-4 w-4 text-accent" />
                </div>
                <p className="mt-2 font-mono text-2xl font-bold text-foreground sm:text-3xl">
                  {stats.totalTrips}
                </p>
                <p className="mt-0.5 text-xs text-foreground-muted">
                  {stats.upcomingCount} upcoming
                </p>
              </Card>

              <Card padding="sm">
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-semibold uppercase tracking-wider text-foreground-muted">
                    Destinations
                  </span>
                  <Globe className="h-4 w-4 text-amber" />
                </div>
                <p className="mt-2 font-mono text-2xl font-bold text-foreground sm:text-3xl">
                  {stats.destinationsCount}
                </p>
                <p className="mt-0.5 text-xs text-foreground-muted">
                  {stats.totalDays} total days
                </p>
              </Card>

              <Card padding="sm">
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-semibold uppercase tracking-wider text-foreground-muted">
                    Budgets
                  </span>
                  <Wallet className="h-4 w-4 text-accent" />
                </div>
                <p className="mt-2 font-mono text-xl font-bold text-foreground sm:text-2xl">
                  {formatCurrency(stats.totalBudget, "PKR")}
                </p>
                <p className="mt-0.5 text-xs text-foreground-muted">
                  {formatCurrency(stats.totalPlanned, "PKR")} planned
                </p>
              </Card>

              <Card padding="sm">
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-semibold uppercase tracking-wider text-foreground-muted">
                    Planned Days
                  </span>
                  <Layers className="h-4 w-4 text-coral" />
                </div>
                <p className="mt-2 font-mono text-2xl font-bold text-foreground sm:text-3xl">
                  {stats.totalDays}
                </p>
                <p className="mt-0.5 text-xs text-foreground-muted">
                  Editable schedules
                </p>
              </Card>
            </section>

            {/* Filter & Search Bar */}
            <section className="flex flex-col justify-between gap-4 rounded-2xl border border-border bg-surface p-4 lg:flex-row lg:items-center">
              <div className="flex flex-wrap items-center gap-1.5">
                {STATUS_FILTERS.map((tab) => {
                  const active = statusFilter === tab.value;
                  return (
                    <button
                      key={tab.value}
                      type="button"
                      onClick={() => setStatusFilter(tab.value)}
                      className={`rounded-xl px-3.5 py-2 text-xs font-semibold transition cursor-pointer ${
                        active
                          ? "bg-foreground text-white"
                          : "text-foreground-muted hover:bg-surface-muted hover:text-foreground"
                      }`}
                    >
                      {tab.label}
                    </button>
                  );
                })}
              </div>

              <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center">
                <div className="relative flex-1 sm:w-64">
                  <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-foreground-muted" />
                  <input
                    type="search"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Search destination or tag..."
                    className="h-10 w-full rounded-xl border border-border bg-background pl-9 pr-3 text-xs text-foreground placeholder:text-foreground-muted/60 focus:border-accent focus:outline-none"
                  />
                </div>

                <select
                  aria-label="Sort trips"
                  value={sortBy}
                  onChange={(e) =>
                    setSortBy(e.target.value as "updated" | "date" | "budget")
                  }
                  className="h-10 rounded-xl border border-border bg-background px-3 text-xs font-medium text-foreground focus:border-accent focus:outline-none cursor-pointer"
                >
                  <option value="updated">Sort: Recently Updated</option>
                  <option value="date">Sort: Departure Date</option>
                  <option value="budget">Sort: Highest Budget</option>
                </select>
              </div>
            </section>

            {/* Trips Grid or Empty States */}
            {trips.length === 0 ? (
              <EmptyState
                title="Your travel studio is empty"
                description="Start planning a new destination from scratch or restore the curated sample trips to explore the itinerary editor."
                actionLabel="Plan Your First Trip"
                onAction={() => router.push("/planner")}
                secondaryAction={
                  <Button variant="outline" onClick={resetSampleData}>
                    Restore Sample Trips
                  </Button>
                }
              />
            ) : filteredTrips.length === 0 ? (
              <EmptyState
                title="No matching trips found"
                description="Try clearing your search filter or switching to another trip status tab."
                actionLabel="Reset Filters"
                onAction={() => {
                  setStatusFilter("all");
                  setSearchQuery("");
                }}
              />
            ) : (
              <section
                aria-label="Your trips"
                className="grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3"
              >
                {filteredTrips.map((trip) => {
                  const plannedCost = getTripTotalCost(trip);
                  const activityCount = getTripActivityCount(trip);
                  const pct =
                    trip.budgetTotal > 0
                      ? Math.min(
                          100,
                          Math.round((plannedCost / trip.budgetTotal) * 100)
                        )
                      : 0;
                  const overBudget = plannedCost > trip.budgetTotal;

                  return (
                    <Card
                      key={trip.id}
                      hoverable
                      padding="none"
                      className="flex flex-col overflow-hidden"
                    >
                      <div className="relative h-40">
                        <DestinationArtwork
                          slug={trip.coverSlug}
                          label={trip.country}
                          className="h-full w-full"
                        />
                        <div className="absolute left-4 top-4 flex items-center gap-2">
                          <Badge
                            tone={STATUS_BADGE_TONE[trip.status]}
                            className="bg-white/95 backdrop-blur-xs capitalize"
                          >
                            {trip.status}
                          </Badge>
                          <span className="rounded-full bg-black/40 px-2.5 py-0.5 font-mono text-[10px] uppercase tracking-wider text-white backdrop-blur-xs">
                            {trip.source}
                          </span>
                        </div>
                        <div className="absolute bottom-3 right-4 rounded-xl bg-white/90 px-2.5 py-1 font-mono text-xs font-semibold text-foreground">
                          {trip.days.length}d · {activityCount} stops
                        </div>
                      </div>

                      <div className="flex flex-1 flex-col justify-between p-5">
                        <div className="space-y-3">
                          <div>
                            <h2 className="text-lg font-semibold tracking-tight text-foreground">
                              {trip.title}
                            </h2>
                            <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-foreground-muted">
                              <span className="inline-flex items-center gap-1">
                                <MapPin className="h-3.5 w-3.5 text-accent" />
                                {trip.destination}
                              </span>
                              <span className="inline-flex items-center gap-1 font-mono">
                                <Calendar className="h-3.5 w-3.5" />
                                {formatDateRange(trip.startDate, trip.endDate)}
                              </span>
                            </div>
                          </div>

                          {/* Budget Progress */}
                          <div className="rounded-xl bg-background/80 p-3">
                            <div className="flex items-center justify-between text-xs">
                              <span className="font-medium text-foreground-muted">
                                Planned ledger
                              </span>
                              <span
                                className={`font-mono font-semibold ${
                                  overBudget ? "text-coral" : "text-foreground"
                                }`}
                              >
                                {formatCurrency(plannedCost, trip.currency)} /{" "}
                                {formatCurrency(trip.budgetTotal, trip.currency)}
                              </span>
                            </div>
                            <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-surface-muted">
                              <div
                                className={`h-full rounded-full transition-all ${
                                  overBudget ? "bg-coral" : "bg-accent"
                                }`}
                                style={{ width: `${pct}%` }}
                              />
                            </div>
                          </div>

                          <div className="flex items-center justify-between text-xs text-foreground-muted">
                            <span className="inline-flex items-center gap-1.5">
                              <Users className="h-3.5 w-3.5" />
                              {trip.travelersAdults + trip.travelersChildren}{" "}
                              travelers ·{" "}
                              <span className="capitalize">{trip.pace}</span>
                            </span>
                          </div>
                        </div>

                        <div className="mt-5 flex items-center gap-2 border-t border-border pt-4">
                          <Link href={`/trips/${trip.id}`} className="flex-1">
                            <Button
                              variant="primary"
                              size="sm"
                              className="w-full"
                              rightIcon={<ArrowRight className="h-3.5 w-3.5" />}
                            >
                              Open Itinerary
                            </Button>
                          </Link>
                          <Button
                            variant="outline"
                            size="sm"
                            aria-label={`Duplicate ${trip.title}`}
                            title="Duplicate trip"
                            onClick={() => handleDuplicate(trip)}
                          >
                            <Copy className="h-3.5 w-3.5" />
                          </Button>
                          <Button
                            variant="outline"
                            size="sm"
                            aria-label={`Delete ${trip.title}`}
                            title="Delete trip"
                            onClick={() => setTripToDelete(trip)}
                            className="hover:border-coral/40 hover:text-coral"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </Button>
                        </div>
                      </div>
                    </Card>
                  );
                })}
              </section>
            )}

            {/* Quick Inspiration Row */}
            <section className="space-y-4 pt-2">
              <div className="flex items-center justify-between">
                <h2 className="text-lg font-semibold text-foreground">
                  Quick-Start Destination Templates
                </h2>
                <Link
                  href="/planner"
                  className="text-xs font-semibold text-accent hover:underline"
                >
                  Open full planner →
                </Link>
              </div>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
                {POPULAR_DESTINATIONS.slice(0, 4).map((dest) => (
                  <Link
                    key={dest.slug}
                    href={`/planner?destination=${encodeURIComponent(
                      `${dest.name}, ${dest.country}`
                    )}`}
                    className="group flex items-center justify-between rounded-2xl border border-border bg-surface p-3.5 transition hover:border-accent/40 hover:shadow-sm"
                  >
                    <div>
                      <p className="text-sm font-semibold text-foreground group-hover:text-accent">
                        {dest.name}
                      </p>
                      <p className="text-xs text-foreground-muted">
                        {dest.recommendedDays}d · ~${dest.avgDailyBudgetUsd}/day
                      </p>
                    </div>
                    <ArrowRight className="h-4 w-4 text-foreground-muted transition group-hover:translate-x-0.5 group-hover:text-accent" />
                  </Link>
                ))}
              </div>
            </section>
          </>
        )}
      </div>

      {/* Delete Confirmation Modal */}
      <Modal
        open={tripToDelete !== null}
        onClose={() => setTripToDelete(null)}
        title="Delete this trip?"
        description="This removes the itinerary from your current workspace."
      >
        <div className="space-y-5">
          <p className="text-sm text-foreground-muted">
            Are you sure you want to delete{" "}
            <span className="font-semibold text-foreground">
              {tripToDelete?.title}
            </span>
            ? You can restore default sample trips anytime in Profile & Settings.
          </p>
          <div className="flex justify-end gap-2.5">
            <Button variant="outline" onClick={() => setTripToDelete(null)}>
              Cancel
            </Button>
            <Button variant="danger" onClick={confirmDelete}>
              Delete Trip
            </Button>
          </div>
        </div>
      </Modal>
    </AppShell>
  );
}
