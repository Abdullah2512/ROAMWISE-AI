"use client";

import React, { Suspense, useState } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { Search, SlidersHorizontal, X } from "lucide-react";
import { AppShell } from "@/components/layout/AppShell";
import { TourCard } from "@/components/tours/TourCard";
import { Button } from "@/components/ui/Button";
import { Input, Select } from "@/components/ui/Input";
import { PageHeader } from "@/components/ui/PageHeader";
import { Pagination } from "@/components/ui/Pagination";
import { DashboardSkeleton } from "@/components/ui/Skeleton";
import { EmptyState, ErrorState } from "@/components/ui/StateViews";
import { tourService } from "@/lib/services";
import { useApi } from "@/lib/useApi";

const PAGE_SIZE = 9;
const FILTER_KEYS = [
  "search",
  "destination",
  "min_price",
  "max_price",
  "min_duration_days",
  "max_duration_days",
] as const;

function ToursBrowser() {
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const page = Math.max(1, Number(params.get("page")) || 1);

  const filters = Object.fromEntries(
    FILTER_KEYS.map((key) => [key, params.get(key) ?? ""])
  ) as Record<(typeof FILTER_KEYS)[number], string>;
  const [draft, setDraft] = useState(filters);
  const [formError, setFormError] = useState<string | null>(null);

  const destinations = useApi("tour-destinations", () => tourService.destinations());
  const tours = useApi(`tours?${params.toString()}`, () =>
    tourService.list({
      page,
      page_size: PAGE_SIZE,
      search: filters.search || undefined,
      destination: filters.destination || undefined,
      min_price: filters.min_price || undefined,
      max_price: filters.max_price || undefined,
      min_duration_days: filters.min_duration_days
        ? Number(filters.min_duration_days)
        : undefined,
      max_duration_days: filters.max_duration_days
        ? Number(filters.max_duration_days)
        : undefined,
    })
  );

  const pushParams = (next: Record<string, string>, nextPage = 1) => {
    const qs = new URLSearchParams();
    for (const [key, value] of Object.entries(next)) {
      if (value.trim()) qs.set(key, value.trim());
    }
    if (nextPage > 1) qs.set("page", String(nextPage));
    router.push(qs.toString() ? `${pathname}?${qs}` : pathname);
  };

  const applyFilters = (e: React.FormEvent) => {
    e.preventDefault();
    const num = (v: string) => (v ? Number(v) : null);
    const [minP, maxP] = [num(draft.min_price), num(draft.max_price)];
    const [minD, maxD] = [num(draft.min_duration_days), num(draft.max_duration_days)];
    if ([minP, maxP, minD, maxD].some((v) => v !== null && (Number.isNaN(v) || v < 0))) {
      setFormError("Prices and durations must be positive numbers.");
      return;
    }
    if (minP !== null && maxP !== null && minP > maxP) {
      setFormError("Minimum price cannot be greater than maximum price.");
      return;
    }
    if (minD !== null && maxD !== null && minD > maxD) {
      setFormError("Minimum days cannot be greater than maximum days.");
      return;
    }
    setFormError(null);
    pushParams(draft);
  };

  const clearFilters = () => {
    const empty = Object.fromEntries(FILTER_KEYS.map((k) => [k, ""])) as typeof filters;
    setDraft(empty);
    setFormError(null);
    router.push(pathname);
  };

  const hasFilters = FILTER_KEYS.some((k) => filters[k]);

  return (
    <div className="space-y-8">
      <PageHeader
        eyebrow="Tour Marketplace"
        title="Pakistan tours,"
        accent="ready to book."
        description="Filter by destination, budget and trip length. Prices are per person in PKR."
      />

      <div className="grid grid-cols-1 gap-8 lg:grid-cols-12">
        <aside className="lg:col-span-3">
          <form
            onSubmit={applyFilters}
            className="space-y-4 rounded-2xl border border-border bg-surface p-5 lg:sticky lg:top-24"
          >
            <div className="flex items-center gap-2 text-sm font-semibold text-foreground">
              <SlidersHorizontal className="h-4 w-4 text-accent" />
              Filters
            </div>
            <Input
              id="filter-search"
              label="Search"
              placeholder="Lakes, forts, Hunza…"
              maxLength={120}
              value={draft.search}
              onChange={(e) => setDraft({ ...draft, search: e.target.value })}
              leftIcon={<Search className="h-4 w-4" />}
            />
            <Select
              id="filter-destination"
              label="Destination"
              value={draft.destination}
              onChange={(e) => setDraft({ ...draft, destination: e.target.value })}
            >
              <option value="">All destinations</option>
              {destinations.data?.items.map((d) => (
                <option key={d.name} value={d.name}>
                  {d.name} ({d.tour_count})
                </option>
              ))}
            </Select>
            <div className="grid grid-cols-2 gap-2">
              <Input
                id="filter-min-price"
                label="Min Rs"
                type="number"
                min={0}
                value={draft.min_price}
                onChange={(e) => setDraft({ ...draft, min_price: e.target.value })}
              />
              <Input
                id="filter-max-price"
                label="Max Rs"
                type="number"
                min={0}
                value={draft.max_price}
                onChange={(e) => setDraft({ ...draft, max_price: e.target.value })}
              />
            </div>
            <div className="grid grid-cols-2 gap-2">
              <Input
                id="filter-min-days"
                label="Min days"
                type="number"
                min={1}
                value={draft.min_duration_days}
                onChange={(e) => setDraft({ ...draft, min_duration_days: e.target.value })}
              />
              <Input
                id="filter-max-days"
                label="Max days"
                type="number"
                min={1}
                value={draft.max_duration_days}
                onChange={(e) => setDraft({ ...draft, max_duration_days: e.target.value })}
              />
            </div>
            {formError && <p className="text-xs font-medium text-coral">{formError}</p>}
            <div className="flex gap-2 pt-1">
              <Button type="submit" variant="secondary" className="flex-1">
                Apply
              </Button>
              {hasFilters && (
                <Button
                  variant="ghost"
                  onClick={clearFilters}
                  leftIcon={<X className="h-3.5 w-3.5" />}
                >
                  Clear
                </Button>
              )}
            </div>
          </form>
        </aside>

        <section className="space-y-5 lg:col-span-9">
          {tours.loading ? (
            <DashboardSkeleton />
          ) : tours.error ? (
            <ErrorState message={tours.error} onRetry={tours.reload} />
          ) : !tours.data || tours.data.items.length === 0 ? (
            <EmptyState
              title="No tours match these filters"
              description="Try a different destination, a wider budget or fewer filters."
              actionLabel={hasFilters ? "Clear filters" : undefined}
              onAction={hasFilters ? clearFilters : undefined}
            />
          ) : (
            <>
              <p className="text-xs text-foreground-muted">
                {tours.data.total} {tours.data.total === 1 ? "tour" : "tours"} found
              </p>
              <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 xl:grid-cols-3">
                {tours.data.items.map((tour) => (
                  <TourCard key={tour.id} tour={tour} />
                ))}
              </div>
              <Pagination
                page={page}
                pageSize={PAGE_SIZE}
                total={tours.data.total}
                onChange={(p) => pushParams(filters, p)}
              />
            </>
          )}
        </section>
      </div>
    </div>
  );
}

export default function ToursPage() {
  return (
    <AppShell>
      <Suspense fallback={<DashboardSkeleton />}>
        <ToursBrowser />
      </Suspense>
    </AppShell>
  );
}
