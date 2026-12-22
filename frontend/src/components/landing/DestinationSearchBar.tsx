"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import { ArrowRight, Clock, MapPin, Wallet } from "lucide-react";
import { Button } from "@/components/ui/Button";

const QUICK_SEARCHES = ["Hunza", "Skardu", "Swat", "Naran", "Lahore", "Chitral"];

/** Hero search: sends the visitor to /tours with real API filters. */
export function DestinationSearchBar() {
  const router = useRouter();
  const [search, setSearch] = useState("");
  const [maxDays, setMaxDays] = useState("");
  const [maxPrice, setMaxPrice] = useState("");

  const go = (term: string) => {
    const params = new URLSearchParams();
    if (term.trim()) params.set("search", term.trim());
    if (maxDays) params.set("max_duration_days", maxDays);
    if (maxPrice) params.set("max_price", maxPrice);
    const qs = params.toString();
    router.push(qs ? `/tours?${qs}` : "/tours");
  };

  return (
    <div className="w-full max-w-4xl">
      <form
        onSubmit={(e) => {
          e.preventDefault();
          go(search);
        }}
        className="rounded-2xl sm:rounded-3xl border border-border bg-surface/95 p-2.5 shadow-[0_20px_50px_-20px_rgba(18,24,38,0.16)] backdrop-blur-md"
      >
        <div className="grid grid-cols-1 gap-2 md:grid-cols-12 md:items-center">
          <div className="md:col-span-5 flex items-center gap-3 rounded-xl px-3 py-2 transition focus-within:bg-surface-muted/70">
            <MapPin className="h-4.5 w-4.5 shrink-0 text-accent" />
            <div className="min-w-0 flex-1">
              <label
                htmlFor="hero-destination"
                className="block text-[10px] font-semibold uppercase tracking-wider text-foreground-muted"
              >
                Where to?
              </label>
              <input
                id="hero-destination"
                type="text"
                maxLength={120}
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Hunza, Skardu, Swat, Lahore..."
                className="w-full bg-transparent text-sm font-medium text-foreground placeholder:text-foreground-muted/60 focus:outline-none"
              />
            </div>
          </div>

          <div className="hidden h-8 w-px bg-border md:block" />

          <div className="md:col-span-3 flex items-center gap-2.5 rounded-xl px-3 py-2 transition focus-within:bg-surface-muted/70">
            <Clock className="h-4.5 w-4.5 shrink-0 text-accent" />
            <div className="flex-1">
              <label
                htmlFor="hero-days"
                className="block text-[10px] font-semibold uppercase tracking-wider text-foreground-muted"
              >
                Trip length
              </label>
              <select
                id="hero-days"
                value={maxDays}
                onChange={(e) => setMaxDays(e.target.value)}
                className="w-full bg-transparent text-xs font-semibold text-foreground focus:outline-none cursor-pointer"
              >
                <option value="">Any length</option>
                <option value="3">Up to 3 days</option>
                <option value="5">Up to 5 days</option>
                <option value="7">Up to 7 days</option>
              </select>
            </div>
          </div>

          <div className="hidden h-8 w-px bg-border md:block" />

          <div className="md:col-span-3 flex items-center justify-between gap-2 pl-3 pr-1 py-1">
            <div className="flex items-center gap-2">
              <Wallet className="h-4 w-4 shrink-0 text-accent" />
              <div>
                <label
                  htmlFor="hero-budget"
                  className="block text-[10px] font-semibold uppercase tracking-wider text-foreground-muted"
                >
                  Budget / person
                </label>
                <select
                  id="hero-budget"
                  value={maxPrice}
                  onChange={(e) => setMaxPrice(e.target.value)}
                  className="bg-transparent text-xs font-semibold text-foreground focus:outline-none cursor-pointer"
                >
                  <option value="">Any budget</option>
                  <option value="30000">Up to Rs 30k</option>
                  <option value="50000">Up to Rs 50k</option>
                  <option value="80000">Up to Rs 80k</option>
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
              Search
            </Button>
          </div>
        </div>
      </form>

      <div className="mt-3 flex flex-wrap items-center gap-1.5 px-1">
        {QUICK_SEARCHES.map((term) => (
          <button
            key={term}
            type="button"
            onClick={() => go(term)}
            className="rounded-full border border-border bg-surface px-3 py-1 text-xs font-medium text-foreground-muted transition hover:border-accent/40 hover:text-accent cursor-pointer"
          >
            {term}
          </button>
        ))}
      </div>
    </div>
  );
}
