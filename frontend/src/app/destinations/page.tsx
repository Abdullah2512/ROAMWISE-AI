"use client";

import React from "react";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { AppShell } from "@/components/layout/AppShell";
import { Card } from "@/components/ui/Card";
import { DestinationArtwork } from "@/components/ui/DestinationArtwork";
import { PageHeader } from "@/components/ui/PageHeader";
import { DashboardSkeleton } from "@/components/ui/Skeleton";
import { EmptyState, ErrorState } from "@/components/ui/StateViews";
import { artworkSlugFor } from "@/lib/destinations";
import { tourService } from "@/lib/services";
import { useApi } from "@/lib/useApi";

export default function DestinationsPage() {
  const destinations = useApi("destinations", () => tourService.destinations());

  return (
    <AppShell>
      <div className="space-y-8">
        <PageHeader
          eyebrow="Explore Pakistan"
          title="Destinations"
          accent="worth the journey."
          description="Every destination below has tours open for booking."
        />
        {destinations.loading ? (
          <DashboardSkeleton />
        ) : destinations.error ? (
          <ErrorState message={destinations.error} onRetry={destinations.reload} />
        ) : !destinations.data || destinations.data.items.length === 0 ? (
          <EmptyState
            title="No destinations yet"
            description="Destinations appear here once tours are published."
          />
        ) : (
          <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {destinations.data.items.map((dest) => (
              <Link key={dest.name} href={`/destinations/${encodeURIComponent(dest.name)}`}>
                <Card hoverable padding="none" className="group overflow-hidden">
                  <div className="relative h-48">
                    <DestinationArtwork
                      slug={artworkSlugFor(dest.name)}
                      alt={dest.name}
                      className="h-full w-full"
                    />
                    <div className="absolute bottom-4 left-4 text-white">
                      <h2 className="text-xl font-semibold">{dest.name}</h2>
                      <p className="text-xs text-white/80">Pakistan</p>
                    </div>
                  </div>
                  <div className="flex items-center justify-between p-4 text-sm">
                    <span className="text-foreground-muted">
                      {dest.tour_count} {dest.tour_count === 1 ? "tour" : "tours"} available
                    </span>
                    <ArrowRight className="h-4 w-4 text-accent transition group-hover:translate-x-0.5" />
                  </div>
                </Card>
              </Link>
            ))}
          </div>
        )}
      </div>
    </AppShell>
  );
}
