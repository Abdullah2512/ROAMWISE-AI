"use client";

import React, { useState } from "react";
import Link from "next/link";
import { ArrowUpRight, Car, Clock, Footprints, MapPin, Train } from "lucide-react";
import { SAMPLE_TRIPS } from "@/data/sample-data";
import { formatCurrency, getDayTotalCost } from "@/lib/format";
import { Badge } from "@/components/ui/Badge";

export function ItineraryPreviewCard() {
  const hunzaTrip = SAMPLE_TRIPS[0];
  const [selectedDayIdx, setSelectedDayIdx] = useState(0);
  const currentDay = hunzaTrip.days[selectedDayIdx] ?? hunzaTrip.days[0];
  const daySpend = getDayTotalCost(currentDay);

  return (
    <div className="rounded-3xl border border-border bg-surface p-4 shadow-[0_24px_60px_-24px_rgba(18,24,38,0.18)] sm:p-6">
      <div className="flex flex-wrap items-start justify-between gap-3 border-b border-border pb-4">
        <div>
          <div className="flex items-center gap-2">
            <Badge tone="accent">Sample Route</Badge>
            <span className="font-mono text-xs text-foreground-muted">
              {hunzaTrip.days.length} Days · Pakistan
            </span>
          </div>
          <h3 className="mt-2 text-lg font-semibold tracking-tight text-foreground">
            {hunzaTrip.title}
          </h3>
          <p className="text-xs text-foreground-muted">
            {currentDay.neighborhood} · {currentDay.weatherSummary}
          </p>
        </div>

        <Link
          href={`/trips/${hunzaTrip.id}`}
          className="inline-flex items-center gap-1 rounded-xl border border-border bg-background px-3 py-1.5 text-xs font-semibold text-foreground transition hover:border-accent/40 hover:text-accent"
        >
          Open
          <ArrowUpRight className="h-3.5 w-3.5" />
        </Link>
      </div>

      {/* Day Switcher */}
      <div className="mt-3.5 flex gap-2 overflow-x-auto pb-1">
        {hunzaTrip.days.map((day, index) => {
          const active = index === selectedDayIdx;
          return (
            <button
              key={day.dayNumber}
              type="button"
              onClick={() => setSelectedDayIdx(index)}
              className={`shrink-0 rounded-xl px-3 py-1.5 text-xs font-medium transition cursor-pointer ${
                active
                  ? "bg-foreground text-white"
                  : "bg-surface-muted text-foreground-muted hover:text-foreground"
              }`}
            >
              Day {day.dayNumber} · {day.neighborhood.split("&")[0].trim()}
            </button>
          );
        })}
      </div>

      {/* Timeline Preview */}
      <div className="mt-3.5 space-y-2.5">
        {currentDay.activities.slice(0, 3).map((act) => (
          <div
            key={act.id}
            className="rounded-2xl border border-border/80 bg-background/65 p-3 transition hover:border-border"
          >
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-start gap-2.5">
                <span className="mt-0.5 rounded-lg bg-surface px-2 py-1 font-mono text-[11px] font-semibold text-foreground ring-1 ring-border">
                  {act.time}
                </span>
                <div>
                  <p className="text-sm font-semibold text-foreground">
                    {act.title}
                  </p>
                  <div className="mt-1 flex flex-wrap items-center gap-2.5 text-[11px] text-foreground-muted">
                    <span className="inline-flex items-center gap-1">
                      <MapPin className="h-3 w-3 text-accent" />
                      {act.location}
                    </span>
                    <span className="inline-flex items-center gap-1">
                      <Clock className="h-3 w-3" />
                      {act.durationMinutes}m
                    </span>
                  </div>
                </div>
              </div>
              <span className="shrink-0 font-mono text-xs font-semibold text-foreground">
                {formatCurrency(act.cost, hunzaTrip.currency)}
              </span>
            </div>

            {act.transitToNext && (
              <div className="mt-2 flex items-center gap-2 border-t border-border/60 pt-1.5 text-[11px] text-foreground-muted">
                {act.transitToNext.mode === "walk" ? (
                  <Footprints className="h-3 w-3 text-accent" />
                ) : act.transitToNext.mode === "taxi" ? (
                  <Car className="h-3 w-3 text-amber" />
                ) : (
                  <Train className="h-3 w-3 text-accent" />
                )}
                <span className="font-medium capitalize">
                  {act.transitToNext.mode} {act.transitToNext.durationMinutes}m
                </span>
                <span>·</span>
                <span className="truncate">{act.transitToNext.routeHint}</span>
              </div>
            )}
          </div>
        ))}
      </div>

      {/* Footer Ledger */}
      <div className="mt-3.5 flex items-center justify-between rounded-2xl bg-surface-muted/80 px-4 py-2.5 text-xs">
        <span className="font-medium text-foreground-muted">
          Day {currentDay.dayNumber} ledger
        </span>
        <span className="font-mono font-semibold text-foreground">
          {formatCurrency(daySpend, hunzaTrip.currency)}
        </span>
      </div>
    </div>
  );
}
