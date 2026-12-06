"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import { ArrowRight, Calendar, MapPin, Users } from "lucide-react";
import { Button } from "@/components/ui/Button";

const QUICK_DESTINATIONS = [
  "Hunza Valley, Pakistan",
  "Skardu & Deosai, Pakistan",
  "Swat & Malam Jabba, Pakistan",
  "Naran & Kaghan, Pakistan",
  "Lahore, Pakistan",
  "Islamabad, Pakistan",
];

export function DestinationSearchBar() {
  const router = useRouter();
  const [destination, setDestination] = useState("");
  const [startDate, setStartDate] = useState("2027-05-14");
  const [endDate, setEndDate] = useState("2027-05-18");
  const [travelers, setTravelers] = useState("2");
  const [error, setError] = useState("");

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = destination.trim();
    if (!trimmed) {
      setError("Enter a destination or pick one below.");
      return;
    }
    setError("");
    const params = new URLSearchParams({
      destination: trimmed,
      start: startDate,
      end: endDate,
      travelers,
    });
    router.push(`/planner?${params.toString()}`);
  };

  return (
    <div className="w-full max-w-4xl">
      <form
        onSubmit={handleSearch}
        className="rounded-2xl sm:rounded-3xl border border-border bg-surface/95 p-2.5 shadow-[0_20px_50px_-20px_rgba(18,24,38,0.16)] backdrop-blur-md"
      >
        <div className="grid grid-cols-1 gap-2 md:grid-cols-12 md:items-center">
          {/* Destination */}
          <div className="md:col-span-4 flex items-center gap-3 rounded-xl px-3 py-2 transition focus-within:bg-surface-muted/70">
            <MapPin className="h-4.5 w-4.5 shrink-0 text-accent" />
            <div className="min-w-0 flex-1">
              <label
                htmlFor="hero-destination"
                className="block text-[10px] font-semibold uppercase tracking-wider text-foreground-muted"
              >
                Destination
              </label>
              <input
                id="hero-destination"
                type="text"
                value={destination}
                onChange={(e) => {
                  setDestination(e.target.value);
                  if (error) setError("");
                }}
                placeholder="Hunza, Skardu, Swat, Lahore..."
                className="w-full bg-transparent text-sm font-medium text-foreground placeholder:text-foreground-muted/60 focus:outline-none"
              />
            </div>
          </div>

          <div className="hidden h-8 w-px bg-border md:block" />

          {/* Dates */}
          <div className="md:col-span-4 flex items-center gap-2.5 rounded-xl px-3 py-2 transition focus-within:bg-surface-muted/70">
            <Calendar className="h-4.5 w-4.5 shrink-0 text-accent" />
            <div className="grid flex-1 grid-cols-2 gap-2">
              <div>
                <label
                  htmlFor="hero-start"
                  className="block text-[10px] font-semibold uppercase tracking-wider text-foreground-muted"
                >
                  From
                </label>
                <input
                  id="hero-start"
                  type="date"
                  value={startDate}
                  onChange={(e) => setStartDate(e.target.value)}
                  className="w-full bg-transparent font-mono text-xs font-medium text-foreground focus:outline-none"
                />
              </div>
              <div>
                <label
                  htmlFor="hero-end"
                  className="block text-[10px] font-semibold uppercase tracking-wider text-foreground-muted"
                >
                  To
                </label>
                <input
                  id="hero-end"
                  type="date"
                  min={startDate}
                  value={endDate}
                  onChange={(e) => setEndDate(e.target.value)}
                  className="w-full bg-transparent font-mono text-xs font-medium text-foreground focus:outline-none"
                />
              </div>
            </div>
          </div>

          <div className="hidden h-8 w-px bg-border md:block" />

          {/* Travelers + Submit */}
          <div className="md:col-span-3 flex items-center justify-between gap-2 pl-3 pr-1 py-1">
            <div className="flex items-center gap-2">
              <Users className="h-4 w-4 shrink-0 text-accent" />
              <div>
                <label
                  htmlFor="hero-travelers"
                  className="block text-[10px] font-semibold uppercase tracking-wider text-foreground-muted"
                >
                  Guests
                </label>
                <select
                  id="hero-travelers"
                  value={travelers}
                  onChange={(e) => setTravelers(e.target.value)}
                  className="bg-transparent text-xs font-semibold text-foreground focus:outline-none cursor-pointer"
                >
                  <option value="1">1 Solo</option>
                  <option value="2">2 Guests</option>
                  <option value="3">3 Guests</option>
                  <option value="4">4 Guests</option>
                  <option value="6">6 Group</option>
                </select>
              </div>
            </div>

            <Button
              type="submit"
              variant="secondary"
              size="md"
              rightIcon={<ArrowRight className="h-4 w-4" />}
              className="rounded-xl sm:rounded-2xl shrink-0"
            >
              Plan
            </Button>
          </div>
        </div>
      </form>

      {error && (
        <p className="mt-2 px-3 text-xs font-medium text-coral">{error}</p>
      )}

      {/* Quick Destination Pills */}
      <div className="mt-3 flex flex-wrap items-center gap-1.5 px-1">
        {QUICK_DESTINATIONS.map((city) => (
          <button
            key={city}
            type="button"
            onClick={() => {
              setDestination(city);
              setError("");
            }}
            className="rounded-full border border-border bg-surface px-3 py-1 text-xs font-medium text-foreground-muted transition hover:border-accent/40 hover:text-accent cursor-pointer"
          >
            {city.replace(", Pakistan", "")}
          </button>
        ))}
      </div>
    </div>
  );
}
