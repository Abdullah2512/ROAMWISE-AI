import React from "react";
import Link from "next/link";
import { ArrowRight, CalendarDays, MapPin } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { DestinationArtwork } from "@/components/ui/DestinationArtwork";
import { artworkSlugFor } from "@/lib/destinations";
import { formatPKR } from "@/lib/format";
import type { Tour } from "@/types/api";

export function TourCard({ tour }: { tour: Tour }) {
  return (
    <Card hoverable padding="none" className="group flex flex-col overflow-hidden">
      <Link href={`/tours/${tour.id}`} className="relative block h-44 sm:h-48">
        <DestinationArtwork
          slug={artworkSlugFor(tour.destination)}
          src={tour.image_urls[0]}
          label={tour.destination}
          alt={tour.title}
          className="h-full w-full"
        />
        <div className="absolute left-3.5 top-3.5 rounded-full bg-black/45 px-2.5 py-1 text-[11px] font-medium text-white backdrop-blur-xs">
          {tour.duration_days} {tour.duration_days === 1 ? "day" : "days"}
        </div>
        <div className="absolute bottom-3 right-3.5 rounded-xl bg-white/95 px-2.5 py-1 font-mono text-xs font-semibold text-foreground shadow-xs">
          {formatPKR(tour.price_per_person)}
          <span className="font-sans font-normal text-foreground-muted"> /person</span>
        </div>
      </Link>

      <div className="flex flex-1 flex-col justify-between p-4 sm:p-5">
        <div>
          <h3 className="text-base font-semibold text-foreground sm:text-lg">
            <Link href={`/tours/${tour.id}`} className="hover:text-accent">
              {tour.title}
            </Link>
          </h3>
          <p className="mt-1 line-clamp-2 text-xs leading-relaxed text-foreground-muted sm:text-sm">
            {tour.description}
          </p>
          <div className="mt-3 flex flex-wrap gap-1.5">
            <span className="inline-flex items-center gap-1 rounded-lg bg-surface-muted px-2 py-1 text-[11px] font-medium text-foreground-muted">
              <MapPin className="h-2.5 w-2.5 text-accent" />
              {tour.destination}
            </span>
            {tour.itinerary.length > 0 && (
              <span className="inline-flex items-center gap-1 rounded-lg bg-surface-muted px-2 py-1 text-[11px] font-medium text-foreground-muted">
                <CalendarDays className="h-2.5 w-2.5 text-accent" />
                Day-by-day itinerary
              </span>
            )}
          </div>
        </div>

        <div className="mt-4 flex items-center justify-between border-t border-border pt-3.5">
          <span className="text-xs text-foreground-muted">Pakistan</span>
          <Link href={`/tours/${tour.id}`}>
            <Button
              variant="outline"
              size="sm"
              rightIcon={<ArrowRight className="h-3.5 w-3.5" />}
            >
              View Tour
            </Button>
          </Link>
        </div>
      </div>
    </Card>
  );
}
