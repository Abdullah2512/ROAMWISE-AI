"use client";

import React from "react";
import Link from "next/link";
import {
  ArrowRight,
  CalendarCheck,
  Compass,
  CreditCard,
  ShieldCheck,
  Sparkles,
} from "lucide-react";
import { Navbar } from "@/components/layout/Navbar";
import { Footer } from "@/components/layout/Footer";
import { DestinationSearchBar } from "@/components/landing/DestinationSearchBar";
import { ItineraryPreviewCard } from "@/components/landing/ItineraryPreviewCard";
import { DestinationArtwork } from "@/components/ui/DestinationArtwork";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { Skeleton } from "@/components/ui/Skeleton";
import { ErrorState } from "@/components/ui/StateViews";
import { TourCard } from "@/components/tours/TourCard";
import { useRoamWise } from "@/context/RoamWiseProvider";
import { artworkSlugFor } from "@/lib/destinations";
import { tourService } from "@/lib/services";
import { useApi } from "@/lib/useApi";

const FEATURES = [
  {
    icon: CalendarCheck,
    title: "Live Departures",
    description: "See real departure dates and remaining seats before you book.",
  },
  {
    icon: CreditCard,
    title: "Flexible Payments",
    description: "Pay by Safepay checkout, bank transfer with proof, or cash.",
  },
  {
    icon: ShieldCheck,
    title: "Verified Bookings",
    description: "Bookings confirm only after the payment is verified.",
  },
  {
    icon: Sparkles,
    title: "AI Travel Planner",
    description: "Generate a day-by-day Pakistan itinerary within your budget.",
  },
];

export default function LandingPage() {
  const { backendStatus, backendMessage } = useRoamWise();
  const tours = useApi("landing-tours", () => tourService.list({ page_size: 6 }));
  const destinations = useApi("landing-destinations", () => tourService.destinations());
  const featured = tours.data?.items.find((t) => t.itinerary.length > 0) ?? null;

  return (
    <div className="flex min-h-screen flex-col bg-background">
      <Navbar />

      <main className="flex-1">
        {/* Hero */}
        <section className="relative overflow-hidden border-b border-border/70">
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-x-0 -top-24 h-[460px] opacity-60"
            style={{
              background:
                "radial-gradient(60% 55% at 25% 15%, rgba(13, 110, 110, 0.10) 0%, transparent 70%), radial-gradient(50% 45% at 85% 20%, rgba(217, 93, 57, 0.08) 0%, transparent 70%)",
            }}
          />

          <div className="relative mx-auto max-w-7xl px-4 pb-12 pt-8 sm:px-6 sm:pb-18 sm:pt-14 lg:px-8">
            <div className="grid grid-cols-1 items-center gap-10 lg:grid-cols-12">
              <div className="lg:col-span-7 space-y-5">
                <div className="inline-flex flex-wrap items-center gap-2 rounded-full border border-border bg-surface/90 px-3.5 py-1.5 text-xs shadow-2xs">
                  <Sparkles className="h-3.5 w-3.5 text-accent" />
                  <span className="font-semibold text-foreground">
                    Pakistan Travel Studio
                  </span>
                  <span className="text-border">|</span>
                  <span className="inline-flex items-center gap-1.5 text-foreground-muted">
                    <span
                      className={`h-2 w-2 rounded-full ${
                        backendStatus === "connected"
                          ? "bg-emerald-500"
                          : backendStatus === "checking"
                            ? "bg-amber animate-pulse"
                            : "bg-coral"
                      }`}
                    />
                    {backendMessage}
                  </span>
                </div>

                <h1 className="text-3xl font-bold tracking-tight text-foreground sm:text-5xl lg:text-[3.35rem] lg:leading-[1.08]">
                  Explore Pakistan{" "}
                  <span className="font-serif font-normal italic text-accent">
                    without the guesswork.
                  </span>
                </h1>

                <p className="max-w-xl text-sm leading-relaxed text-foreground-muted sm:text-base">
                  Book curated tours to Hunza, Skardu, Swat, Naran, Lahore and
                  Karachi with live departures, transparent PKR pricing and
                  secure payments.
                </p>

                <DestinationSearchBar />
              </div>

              <div className="lg:col-span-5">
                <ItineraryPreviewCard tour={featured} loading={tours.loading} />
              </div>
            </div>
          </div>
        </section>

        {/* Popular Destinations in Pakistan */}
        <section
          id="destinations"
          className="mx-auto max-w-7xl px-4 py-14 sm:px-6 sm:py-16 lg:px-8"
        >
          <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
            <div className="space-y-1.5">
              <Badge tone="amber">Explore Pakistan</Badge>
              <h2 className="text-2xl font-bold tracking-tight text-foreground sm:text-3xl">
                Popular Destinations & Tours
              </h2>
            </div>
            <Link href="/tours">
              <Button
                variant="primary"
                size="sm"
                rightIcon={<Compass className="h-4 w-4" />}
              >
                All Tours
              </Button>
            </Link>
          </div>

          <div className="mt-8">
            {tours.loading ? (
              <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
                {Array.from({ length: 3 }).map((_, i) => (
                  <Skeleton key={i} className="h-80 w-full rounded-2xl" />
                ))}
              </div>
            ) : tours.error ? (
              <ErrorState message={tours.error} onRetry={tours.reload} />
            ) : tours.data && tours.data.items.length > 0 ? (
              <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
                {tours.data.items.map((tour) => (
                  <TourCard key={tour.id} tour={tour} />
                ))}
              </div>
            ) : (
              <p className="rounded-2xl border border-dashed border-border p-8 text-center text-sm text-foreground-muted">
                No tours are published yet. Check back soon.
              </p>
            )}
          </div>

          {destinations.data && destinations.data.items.length > 0 && (
            <div className="mt-10">
              <h3 className="text-sm font-semibold uppercase tracking-wider text-foreground-muted">
                Browse by destination
              </h3>
              <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
                {destinations.data.items.map((dest) => (
                  <Link
                    key={dest.name}
                    href={`/destinations/${encodeURIComponent(dest.name)}`}
                    className="group relative h-28 overflow-hidden rounded-2xl border border-border"
                  >
                    <DestinationArtwork
                      slug={artworkSlugFor(dest.name)}
                      alt={dest.name}
                      className="h-full w-full"
                    />
                    <div className="absolute inset-x-3 bottom-2.5 text-white">
                      <p className="text-sm font-semibold leading-tight">{dest.name}</p>
                      <p className="text-[11px] text-white/80">
                        {dest.tour_count} {dest.tour_count === 1 ? "tour" : "tours"}
                      </p>
                    </div>
                  </Link>
                ))}
              </div>
            </div>
          )}
        </section>

        {/* Compact Features Strip */}
        <section
          id="features"
          className="border-y border-border/80 bg-surface-muted/45 py-14"
        >
          <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
            <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-end">
              <h2 className="text-2xl font-bold tracking-tight text-foreground">
                Book with Confidence
              </h2>
              <Link
                href="/destinations"
                className="text-xs font-semibold text-accent hover:underline"
              >
                Explore destinations →
              </Link>
            </div>

            <div className="mt-7 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
              {FEATURES.map((feat) => {
                const Icon = feat.icon;
                return (
                  <Card key={feat.title} padding="sm" className="space-y-2.5">
                    <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-accent/10 text-accent">
                      <Icon className="h-4.5 w-4.5" />
                    </div>
                    <h3 className="text-sm font-semibold text-foreground">
                      {feat.title}
                    </h3>
                    <p className="text-xs leading-relaxed text-foreground-muted">
                      {feat.description}
                    </p>
                  </Card>
                );
              })}
            </div>
          </div>
        </section>

        {/* Compact CTA */}
        <section className="mx-auto max-w-7xl px-4 py-14 sm:px-6 lg:px-8">
          <div className="flex flex-col items-start justify-between gap-6 rounded-3xl bg-foreground px-6 py-9 text-white sm:px-10 lg:flex-row lg:items-center">
            <div className="space-y-1.5">
              <h2 className="text-2xl font-bold tracking-tight sm:text-3xl">
                Want a trip built around you?
              </h2>
              <p className="text-sm text-white/75">
                Tell the AI planner your budget, dates and interests, or book
                one of our guided tours.
              </p>
            </div>
            <div className="flex flex-wrap gap-3">
              <Link href="/planner">
                <Button
                  variant="secondary"
                  size="md"
                  rightIcon={<ArrowRight className="h-4 w-4" />}
                >
                  Open Planner
                </Button>
              </Link>
              <Link href="/tours">
                <Button
                  variant="outline"
                  size="md"
                  className="border-white/25 bg-white/10 text-white hover:bg-white/20 hover:text-white"
                >
                  Browse Tours
                </Button>
              </Link>
            </div>
          </div>
        </section>
      </main>

      <Footer />
    </div>
  );
}
