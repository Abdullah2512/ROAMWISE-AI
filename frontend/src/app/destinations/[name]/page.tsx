"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { ArrowLeft, Sparkles } from "lucide-react";
import { AppShell } from "@/components/layout/AppShell";
import { TourCard } from "@/components/tours/TourCard";
import { Button } from "@/components/ui/Button";
import { DestinationArtwork } from "@/components/ui/DestinationArtwork";
import { Pagination } from "@/components/ui/Pagination";
import { DashboardSkeleton } from "@/components/ui/Skeleton";
import { ErrorState } from "@/components/ui/StateViews";
import { artworkSlugFor, PLANNER_DESTINATIONS } from "@/lib/destinations";
import { tourService } from "@/lib/services";
import { useApi } from "@/lib/useApi";

const PAGE_SIZE = 9;

export default function DestinationDetailPage() {
  const params = useParams<{ name: string }>();
  const name = decodeURIComponent(params.name);
  const [page, setPage] = useState(1);
  const detail = useApi(`destination-${name}-${page}`, () =>
    tourService.destination(name, { page, page_size: PAGE_SIZE })
  );
  const displayName = detail.data?.name ?? name;
  const plannerMatch = PLANNER_DESTINATIONS.find(
    (d) => d.toLowerCase() === displayName.toLowerCase()
  );

  return (
    <AppShell>
      <div className="space-y-8">
        <Link
          href="/destinations"
          className="inline-flex items-center gap-2 text-xs font-semibold text-foreground-muted transition hover:text-foreground"
        >
          <ArrowLeft className="h-4 w-4" />
          All destinations
        </Link>

        <div className="relative h-56 overflow-hidden rounded-3xl sm:h-72">
          <DestinationArtwork
            slug={artworkSlugFor(displayName)}
            alt={displayName}
            className="h-full w-full"
          />
          <div className="absolute bottom-6 left-6 right-6 flex flex-wrap items-end justify-between gap-4 text-white">
            <div>
              <p className="font-mono text-[11px] uppercase tracking-[0.18em] text-white/80">
                Pakistan
              </p>
              <h1 className="text-3xl font-bold tracking-tight sm:text-4xl">{displayName}</h1>
            </div>
            {plannerMatch && (
              <Link href={`/planner?destination=${encodeURIComponent(plannerMatch)}`}>
                <Button variant="secondary" size="sm" leftIcon={<Sparkles className="h-3.5 w-3.5" />}>
                  Plan a custom trip
                </Button>
              </Link>
            )}
          </div>
        </div>

        {detail.loading ? (
          <DashboardSkeleton />
        ) : detail.error || !detail.data ? (
          <ErrorState
            title="Destination unavailable"
            message={detail.error ?? "This destination could not be loaded."}
            onRetry={detail.reload}
          />
        ) : (
          <>
            <p className="text-sm text-foreground-muted">
              {detail.data.total} {detail.data.total === 1 ? "tour" : "tours"} in {displayName}
            </p>
            <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
              {detail.data.tours.map((tour) => (
                <TourCard key={tour.id} tour={tour} />
              ))}
            </div>
            <Pagination page={page} pageSize={PAGE_SIZE} total={detail.data.total} onChange={setPage} />
          </>
        )}
      </div>
    </AppShell>
  );
}
