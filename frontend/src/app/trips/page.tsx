"use client";

import React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowRight, Calendar, MapPin, Plus } from "lucide-react";
import { AppShell } from "@/components/layout/AppShell";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { DestinationArtwork } from "@/components/ui/DestinationArtwork";
import { EmptyState } from "@/components/ui/StateViews";
import { useRoamWise } from "@/context/RoamWiseProvider";
import { formatCurrency, formatDateRange, getTripTotalCost } from "@/lib/format";

export default function TripsIndexPage() {
  const router = useRouter();
  const { trips } = useRoamWise();

  return (
    <AppShell>
      <div className="space-y-6">
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
          <div>
            <h1 className="text-3xl font-bold tracking-tight text-foreground">
              All Itineraries
            </h1>
            <p className="mt-1 text-sm text-foreground-muted">
              Select a route to inspect daily schedules, transit legs, and cost ledgers.
            </p>
          </div>
          <Link href="/planner">
            <Button
              variant="secondary"
              leftIcon={<Plus className="h-4 w-4" />}
            >
              Plan New Trip
            </Button>
          </Link>
        </div>

        {trips.length === 0 ? (
          <EmptyState
            title="No itineraries yet"
            description="Create your first trip in the planner to build a multi-day route."
            actionLabel="Open Trip Planner"
            onAction={() => router.push("/planner")}
          />
        ) : (
          <div className="grid grid-cols-1 gap-5 md:grid-cols-2 lg:grid-cols-3">
            {trips.map((trip) => (
              <Card key={trip.id} hoverable padding="none" className="overflow-hidden">
                <div className="relative h-36">
                  <DestinationArtwork
                    slug={trip.coverSlug}
                    label={trip.country}
                    className="h-full w-full"
                  />
                  <div className="absolute left-4 top-4">
                    <Badge className="bg-white/90 capitalize">{trip.status}</Badge>
                  </div>
                </div>
                <div className="space-y-3 p-5">
                  <h2 className="text-lg font-semibold text-foreground">
                    {trip.title}
                  </h2>
                  <div className="flex flex-wrap gap-3 text-xs text-foreground-muted">
                    <span className="inline-flex items-center gap-1">
                      <MapPin className="h-3.5 w-3.5 text-accent" />
                      {trip.destination}
                    </span>
                    <span className="inline-flex items-center gap-1 font-mono">
                      <Calendar className="h-3.5 w-3.5" />
                      {formatDateRange(trip.startDate, trip.endDate)}
                    </span>
                  </div>
                  <div className="flex items-center justify-between border-t border-border pt-3">
                    <span className="font-mono text-xs font-semibold text-foreground">
                      {formatCurrency(getTripTotalCost(trip), trip.currency)} planned
                    </span>
                    <Link href={`/trips/${trip.id}`}>
                      <Button
                        variant="outline"
                        size="sm"
                        rightIcon={<ArrowRight className="h-3.5 w-3.5" />}
                      >
                        Open
                      </Button>
                    </Link>
                  </div>
                </div>
              </Card>
            ))}
          </div>
        )}
      </div>
    </AppShell>
  );
}
