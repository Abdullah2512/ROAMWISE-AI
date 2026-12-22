"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import {
  ArrowLeft,
  CalendarDays,
  Clock,
  MapPin,
  Minus,
  Plus,
  ShieldCheck,
  Users,
} from "lucide-react";
import { AppShell } from "@/components/layout/AppShell";
import { AlertBox } from "@/components/ui/AlertBox";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { DestinationArtwork } from "@/components/ui/DestinationArtwork";
import { ItinerarySkeleton } from "@/components/ui/Skeleton";
import { ErrorState } from "@/components/ui/StateViews";
import { useRoamWise } from "@/context/RoamWiseProvider";
import { describeError } from "@/lib/api";
import { artworkSlugFor } from "@/lib/destinations";
import { formatDate, formatPKR, formatShortDate, toNumber } from "@/lib/format";
import { bookingService, tourService } from "@/lib/services";
import { useApi } from "@/lib/useApi";

export default function TourDetailPage() {
  const { id } = useParams<{ id: string }>();
  const tourId = Number(id);
  const router = useRouter();
  const { isAuthenticated, user, pushToast } = useRoamWise();

  const tour = useApi(Number.isInteger(tourId) ? `tour-${tourId}` : null, () =>
    tourService.get(tourId)
  );
  const departures = useApi(Number.isInteger(tourId) ? `departures-${tourId}` : null, () =>
    tourService.departures(tourId)
  );

  const [photoIdx, setPhotoIdx] = useState(0);
  const [selectedDate, setSelectedDate] = useState<string | null>(null);
  const [travelers, setTravelers] = useState(2);
  const [booking, setBooking] = useState(false);
  const [bookError, setBookError] = useState<string | null>(null);

  if (!Number.isInteger(tourId) || tourId < 1) {
    return (
      <AppShell>
        <ErrorState title="Tour not found" message="This tour link is invalid." />
      </AppShell>
    );
  }

  if (tour.loading) {
    return (
      <AppShell>
        <ItinerarySkeleton />
      </AppShell>
    );
  }
  if (tour.error || !tour.data) {
    return (
      <AppShell>
        <ErrorState
          title="Tour unavailable"
          message={tour.error ?? "This tour could not be loaded."}
          onRetry={tour.reload}
          action={
            <Link href="/tours">
              <Button variant="outline" size="sm">
                Browse tours
              </Button>
            </Link>
          }
        />
      </AppShell>
    );
  }

  const t = tour.data;
  const departureList = departures.data?.items ?? [];
  const selected = departureList.find((d) => d.departure_date === selectedDate) ?? null;
  const maxTravelers = selected ? selected.available_seats : 20;
  const total = toNumber(t.price_per_person) * travelers;
  const photos = t.image_urls;

  const handleBook = async () => {
    setBookError(null);
    if (!isAuthenticated) {
      router.push(`/sign-in?next=${encodeURIComponent(`/tours/${t.id}`)}`);
      return;
    }
    if (user?.role !== "customer") {
      setBookError("Administrator accounts cannot make bookings. Sign in as a customer.");
      return;
    }
    if (!selected) {
      setBookError("Choose a departure date first.");
      return;
    }
    if (travelers < 1 || travelers > selected.available_seats) {
      setBookError(`Choose between 1 and ${selected.available_seats} travelers.`);
      return;
    }
    setBooking(true);
    try {
      const created = await bookingService.create({
        tour_id: t.id,
        departure_date: selected.departure_date,
        travelers,
      });
      pushToast({
        variant: "success",
        title: "Seats reserved",
        description: `Booking ${created.booking_reference} is pending payment.`,
      });
      router.push(`/checkout/${created.id}`);
    } catch (error) {
      setBookError(describeError(error, "Could not create the booking."));
      departures.reload();
      setBooking(false);
    }
  };

  return (
    <AppShell>
      <div className="space-y-8">
        <Link
          href="/tours"
          className="inline-flex items-center gap-2 text-xs font-semibold text-foreground-muted transition hover:text-foreground"
        >
          <ArrowLeft className="h-4 w-4" />
          All tours
        </Link>

        {/* Gallery */}
        <div className="space-y-3">
          <div className="relative h-64 overflow-hidden rounded-3xl sm:h-96">
            <DestinationArtwork
              slug={artworkSlugFor(t.destination)}
              src={photos[photoIdx]}
              alt={t.title}
              className="h-full w-full"
            />
            <div className="absolute bottom-5 left-5 right-5 text-white">
              <Badge tone="amber" className="bg-black/40 text-white border-white/20">
                {t.destination}
              </Badge>
              <h1 className="mt-2 text-2xl font-bold tracking-tight sm:text-4xl">{t.title}</h1>
            </div>
          </div>
          {photos.length > 1 && (
            <div className="flex gap-2 overflow-x-auto pb-1">
              {photos.map((src, idx) => (
                <button
                  key={src}
                  type="button"
                  onClick={() => setPhotoIdx(idx)}
                  className={`h-16 w-24 shrink-0 overflow-hidden rounded-xl border-2 transition cursor-pointer ${
                    idx === photoIdx ? "border-accent" : "border-transparent opacity-75"
                  }`}
                  aria-label={`Show photo ${idx + 1}`}
                >
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={src} alt="" className="h-full w-full object-cover" />
                </button>
              ))}
            </div>
          )}
        </div>

        <div className="grid grid-cols-1 gap-8 lg:grid-cols-3">
          {/* Details */}
          <div className="space-y-6 lg:col-span-2">
            <div className="flex flex-wrap gap-2.5 text-xs">
              <span className="inline-flex items-center gap-1.5 rounded-xl bg-surface px-3 py-2 ring-1 ring-border">
                <Clock className="h-3.5 w-3.5 text-accent" />
                {t.duration_days} days
              </span>
              <span className="inline-flex items-center gap-1.5 rounded-xl bg-surface px-3 py-2 ring-1 ring-border">
                <MapPin className="h-3.5 w-3.5 text-accent" />
                {t.destination}, Pakistan
              </span>
              <span className="inline-flex items-center gap-1.5 rounded-xl bg-surface px-3 py-2 ring-1 ring-border">
                <CalendarDays className="h-3.5 w-3.5 text-accent" />
                {departureList.length} upcoming{" "}
                {departureList.length === 1 ? "departure" : "departures"}
              </span>
            </div>

            <Card>
              <h2 className="text-lg font-semibold text-foreground">About this tour</h2>
              <p className="mt-2 whitespace-pre-line text-sm leading-relaxed text-foreground-muted">
                {t.description}
              </p>
            </Card>

            <Card>
              <h2 className="text-lg font-semibold text-foreground">Itinerary</h2>
              {t.itinerary.length === 0 ? (
                <p className="mt-2 text-sm text-foreground-muted">
                  The detailed day-by-day plan will be shared after booking.
                </p>
              ) : (
                <ol className="mt-4 space-y-4">
                  {t.itinerary.map((day) => (
                    <li key={day.day} className="flex gap-4">
                      <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-accent/10 font-mono text-xs font-semibold text-accent">
                        D{day.day}
                      </span>
                      <div className="border-b border-border pb-4 last:border-0">
                        <p className="text-sm font-semibold text-foreground">{day.title}</p>
                        <p className="mt-1 text-sm leading-relaxed text-foreground-muted">
                          {day.description}
                        </p>
                      </div>
                    </li>
                  ))}
                </ol>
              )}
            </Card>
          </div>

          {/* Booking panel */}
          <div>
            <Card className="space-y-5 lg:sticky lg:top-24">
              <div>
                <p className="text-xs font-semibold uppercase tracking-wider text-foreground-muted">
                  Price per person
                </p>
                <p className="mt-1 font-mono text-2xl font-semibold text-foreground">
                  {formatPKR(t.price_per_person)}
                </p>
              </div>

              <div className="space-y-2">
                <p className="text-xs font-semibold uppercase tracking-wider text-foreground-muted">
                  Departure date
                </p>
                {departures.loading ? (
                  <p className="text-sm text-foreground-muted">Loading departures…</p>
                ) : departures.error ? (
                  <ErrorState message={departures.error} onRetry={departures.reload} />
                ) : departureList.length === 0 ? (
                  <p className="rounded-xl bg-surface-muted p-3 text-sm text-foreground-muted">
                    No departures are open for booking right now.
                  </p>
                ) : (
                  <div className="grid gap-2">
                    {departureList.map((d) => {
                      const active = d.departure_date === selectedDate;
                      return (
                        <button
                          key={d.id}
                          type="button"
                          onClick={() => {
                            setSelectedDate(d.departure_date);
                            setTravelers((n) => Math.min(Math.max(n, 1), d.available_seats));
                            setBookError(null);
                          }}
                          className={`flex items-center justify-between rounded-xl border px-3.5 py-2.5 text-left text-sm transition cursor-pointer ${
                            active
                              ? "border-accent bg-accent/8 ring-2 ring-accent/15"
                              : "border-border hover:border-foreground/25"
                          }`}
                        >
                          <span className="font-medium text-foreground">
                            {formatShortDate(d.departure_date)}
                          </span>
                          <span
                            className={`text-xs ${
                              d.available_seats <= 3 ? "text-coral" : "text-foreground-muted"
                            }`}
                          >
                            {d.available_seats} seats left
                          </span>
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>

              <div className="space-y-2">
                <p className="text-xs font-semibold uppercase tracking-wider text-foreground-muted">
                  Travelers
                </p>
                <div className="flex items-center justify-between rounded-xl border border-border px-3 py-2">
                  <Users className="h-4 w-4 text-accent" />
                  <div className="flex items-center gap-3">
                    <button
                      type="button"
                      onClick={() => setTravelers((n) => Math.max(1, n - 1))}
                      disabled={travelers <= 1}
                      className="rounded-lg p-1.5 ring-1 ring-border transition hover:bg-surface-muted disabled:opacity-40 cursor-pointer"
                      aria-label="Fewer travelers"
                    >
                      <Minus className="h-3.5 w-3.5" />
                    </button>
                    <span className="w-6 text-center font-mono text-sm font-semibold">
                      {travelers}
                    </span>
                    <button
                      type="button"
                      onClick={() => setTravelers((n) => Math.min(maxTravelers, n + 1))}
                      disabled={travelers >= maxTravelers}
                      className="rounded-lg p-1.5 ring-1 ring-border transition hover:bg-surface-muted disabled:opacity-40 cursor-pointer"
                      aria-label="More travelers"
                    >
                      <Plus className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              </div>

              <div className="flex items-center justify-between border-t border-border pt-4">
                <span className="text-sm text-foreground-muted">
                  Total for {travelers} {travelers === 1 ? "traveler" : "travelers"}
                </span>
                <span className="font-mono text-lg font-semibold text-foreground">
                  {formatPKR(total)}
                </span>
              </div>

              {bookError && <AlertBox title="Booking not created">{bookError}</AlertBox>}

              <Button
                variant="secondary"
                size="lg"
                className="w-full"
                loading={booking}
                disabled={departureList.length === 0}
                onClick={handleBook}
              >
                {isAuthenticated ? "Reserve & Continue to Payment" : "Sign in to Book"}
              </Button>
              <p className="flex items-start gap-2 text-[11px] leading-relaxed text-foreground-muted">
                <ShieldCheck className="mt-0.5 h-3.5 w-3.5 shrink-0 text-accent" />
                Seats are held while your booking is pending. It is confirmed once
                payment is verified.
                {selected && ` Departs ${formatDate(selected.departure_date)}.`}
              </p>
            </Card>
          </div>
        </div>
      </div>
    </AppShell>
  );
}
