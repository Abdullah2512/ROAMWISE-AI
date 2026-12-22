"use client";

import React, { useState } from "react";
import Link from "next/link";
import { ArrowUpRight, CalendarDays, MapPin } from "lucide-react";
import { Badge } from "@/components/ui/Badge";
import { Skeleton } from "@/components/ui/Skeleton";
import { formatPKR } from "@/lib/format";
import type { Tour } from "@/types/api";

/** Hero preview of a real tour's day-by-day itinerary from the API. */
export function ItineraryPreviewCard({
  tour,
  loading,
}: {
  tour: Tour | null;
  loading: boolean;
}) {
  const [selectedDayIdx, setSelectedDayIdx] = useState(0);

  if (loading) {
    return (
      <div className="space-y-3 rounded-3xl border border-border bg-surface p-6">
        <Skeleton className="h-5 w-32" />
        <Skeleton className="h-7 w-3/4" />
        <Skeleton className="h-9 w-full" />
        <Skeleton className="h-20 w-full" />
        <Skeleton className="h-20 w-full" />
      </div>
    );
  }
  if (!tour || tour.itinerary.length === 0) return null;

  const days = tour.itinerary;
  const currentDay = days[selectedDayIdx] ?? days[0];

  return (
    <div className="rounded-3xl border border-border bg-surface p-4 shadow-[0_24px_60px_-24px_rgba(18,24,38,0.18)] sm:p-6">
      <div className="flex flex-wrap items-start justify-between gap-3 border-b border-border pb-4">
        <div>
          <div className="flex items-center gap-2">
            <Badge tone="accent">Featured Tour</Badge>
            <span className="font-mono text-xs text-foreground-muted">
              {tour.duration_days} Days · {tour.destination}
            </span>
          </div>
          <h3 className="mt-2 text-lg font-semibold tracking-tight text-foreground">
            {tour.title}
          </h3>
          <p className="text-xs text-foreground-muted">
            From {formatPKR(tour.price_per_person)} per person
          </p>
        </div>

        <Link
          href={`/tours/${tour.id}`}
          className="inline-flex items-center gap-1 rounded-xl border border-border bg-background px-3 py-1.5 text-xs font-semibold text-foreground transition hover:border-accent/40 hover:text-accent"
        >
          Open
          <ArrowUpRight className="h-3.5 w-3.5" />
        </Link>
      </div>

      <div className="mt-3.5 flex gap-2 overflow-x-auto pb-1">
        {days.map((day, index) => (
          <button
            key={day.day}
            type="button"
            onClick={() => setSelectedDayIdx(index)}
            className={`shrink-0 rounded-xl px-3 py-1.5 text-xs font-medium transition cursor-pointer ${
              index === selectedDayIdx
                ? "bg-foreground text-white"
                : "bg-surface-muted text-foreground-muted hover:text-foreground"
            }`}
          >
            Day {day.day}
          </button>
        ))}
      </div>

      <div className="mt-3.5 rounded-2xl border border-border/80 bg-background/65 p-4">
        <div className="flex items-start gap-2.5">
          <span className="mt-0.5 rounded-lg bg-surface px-2 py-1 font-mono text-[11px] font-semibold text-foreground ring-1 ring-border">
            D{currentDay.day}
          </span>
          <div>
            <p className="text-sm font-semibold text-foreground">{currentDay.title}</p>
            <p className="mt-1 text-xs leading-relaxed text-foreground-muted">
              {currentDay.description}
            </p>
          </div>
        </div>
      </div>

      <div className="mt-4 flex items-center justify-between rounded-2xl bg-surface-muted/70 px-4 py-3 text-xs">
        <span className="inline-flex items-center gap-1.5 text-foreground-muted">
          <MapPin className="h-3.5 w-3.5 text-accent" />
          {tour.destination}, Pakistan
        </span>
        <span className="inline-flex items-center gap-1.5 font-medium text-foreground">
          <CalendarDays className="h-3.5 w-3.5 text-accent" />
          Live departures
        </span>
      </div>
    </div>
  );
}
