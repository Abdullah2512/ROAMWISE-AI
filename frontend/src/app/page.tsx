"use client";

import React from "react";
import Link from "next/link";
import {
  ArrowRight,
  Compass,
  CreditCard,
  MapPin,
  RefreshCw,
  Route,
  Sparkles,
  Train,
} from "lucide-react";
import { Navbar } from "@/components/layout/Navbar";
import { Footer } from "@/components/layout/Footer";
import { DestinationSearchBar } from "@/components/landing/DestinationSearchBar";
import { ItineraryPreviewCard } from "@/components/landing/ItineraryPreviewCard";
import { DestinationArtwork } from "@/components/ui/DestinationArtwork";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { POPULAR_DESTINATIONS } from "@/data/sample-data";
import { useRoamWise } from "@/context/RoamWiseProvider";

const FEATURES = [
  {
    icon: Route,
    title: "Smart Route Flow",
    description: "Group valleys, forts, and food streets cleanly by zone.",
  },
  {
    icon: CreditCard,
    title: "Live PKR & USD Ledgers",
    description: "Track stays, jeep rides, dining, and passes per day.",
  },
  {
    icon: Train,
    title: "Clear Transit Legs",
    description: "See drive times, walking legs, and pass timings between stops.",
  },
  {
    icon: RefreshCw,
    title: "FastAPI Replanning",
    description: "Adapt routes when weather or road conditions shift.",
  },
];

export default function LandingPage() {
  const { backendStatus, backendMessage } = useRoamWise();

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
                  Plan routes across Hunza, Skardu, Swat, Naran, Lahore,
                  Islamabad, and Karachi with clear daily costs and transit legs.
                </p>

                <DestinationSearchBar />
              </div>

              <div className="lg:col-span-5">
                <ItineraryPreviewCard />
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
            <Link href="/planner">
              <Button
                variant="primary"
                size="sm"
                rightIcon={<Compass className="h-4 w-4" />}
              >
                Custom Trip
              </Button>
            </Link>
          </div>

          <div className="mt-8 grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {POPULAR_DESTINATIONS.map((dest) => (
              <Card
                key={dest.slug}
                hoverable
                padding="none"
                className="group flex flex-col overflow-hidden"
              >
                <div className="relative h-44 sm:h-48">
                  <DestinationArtwork
                    slug={dest.slug}
                    label={dest.region}
                    alt={`${dest.name}, ${dest.country}`}
                    className="h-full w-full"
                  />
                  <div className="absolute left-3.5 top-3.5 rounded-full bg-black/45 px-2.5 py-1 text-[11px] font-medium text-white backdrop-blur-xs">
                    {dest.bestSeason}
                  </div>
                  <div className="absolute bottom-3 right-3.5 rounded-xl bg-white/95 px-2.5 py-1 font-mono text-xs font-semibold text-foreground shadow-xs">
                    ~${dest.avgDailyBudgetUsd}/day
                  </div>
                </div>

                <div className="flex flex-1 flex-col justify-between p-4 sm:p-5">
                  <div>
                    <div className="flex items-center justify-between gap-2">
                      <h3 className="text-base font-semibold text-foreground sm:text-lg">
                        {dest.name}
                      </h3>
                      <span className="font-mono text-xs text-foreground-muted">
                        {dest.recommendedDays}d tour
                      </span>
                    </div>
                    <p className="mt-1 text-xs leading-relaxed text-foreground-muted sm:text-sm">
                      {dest.tagline}
                    </p>

                    <div className="mt-3 flex flex-wrap gap-1.5">
                      {dest.highlights.map((item) => (
                        <span
                          key={item}
                          className="inline-flex items-center gap-1 rounded-lg bg-surface-muted px-2 py-1 text-[11px] font-medium text-foreground-muted"
                        >
                          <MapPin className="h-2.5 w-2.5 text-accent" />
                          {item}
                        </span>
                      ))}
                    </div>
                  </div>

                  <div className="mt-4 flex items-center justify-between border-t border-border pt-3.5">
                    <span className="text-xs text-foreground-muted">
                      {dest.country}
                    </span>
                    <Link
                      href={`/planner?destination=${encodeURIComponent(
                        `${dest.name}, ${dest.country}`
                      )}`}
                    >
                      <Button
                        variant="outline"
                        size="sm"
                        rightIcon={<ArrowRight className="h-3.5 w-3.5" />}
                      >
                        Plan Route
                      </Button>
                    </Link>
                  </div>
                </div>
              </Card>
            ))}
          </div>
        </section>

        {/* Compact Features Strip */}
        <section
          id="features"
          className="border-y border-border/80 bg-surface-muted/45 py-14"
        >
          <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
            <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-end">
              <h2 className="text-2xl font-bold tracking-tight text-foreground">
                Built for Real Routes
              </h2>
              <Link
                href="/dashboard"
                className="text-xs font-semibold text-accent hover:underline"
              >
                View Sample Dashboard →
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
                Ready to build your Pakistan itinerary?
              </h2>
              <p className="text-sm text-white/75">
                Start in the Trip Planner or explore pre-built Hunza, Skardu,
                Lahore, and Swat routes.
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
              <Link href="/dashboard">
                <Button
                  variant="outline"
                  size="md"
                  className="border-white/25 bg-white/10 text-white hover:bg-white/20 hover:text-white"
                >
                  Dashboard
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
