"use client";

import React from "react";
import Link from "next/link";
import { Compass, ArrowUpRight } from "lucide-react";
import { useRoamWise } from "@/context/RoamWiseProvider";

export function Footer() {
  const { backendStatus, backendMessage, user } = useRoamWise();

  return (
    <footer className="no-print mt-auto border-t border-border bg-surface">
      <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 gap-8 md:grid-cols-12">
          <div className="md:col-span-5 space-y-3">
            <Link href="/" className="inline-flex items-center gap-2.5">
              <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-foreground text-white">
                <Compass className="h-4 w-4 text-amber" />
              </div>
              <span className="text-base font-bold tracking-tight text-foreground">
                RoamWise<span className="text-accent">.ai</span>
              </span>
            </Link>
            <p className="max-w-xs text-xs leading-relaxed text-foreground-muted">
              Curated Pakistan tours with live departures, secure booking,
              and an AI travel planner for custom routes.
            </p>
            <div className="inline-flex items-center gap-2 rounded-full border border-border bg-background px-3 py-1 text-xs">
              <span
                className={`h-2 w-2 rounded-full ${
                  backendStatus === "connected"
                    ? "bg-emerald-500"
                    : backendStatus === "checking"
                      ? "bg-amber animate-pulse"
                      : "bg-coral"
                }`}
              />
              <span className="font-medium text-foreground-muted">
                {backendMessage}
              </span>
            </div>
          </div>

          <div className="md:col-span-2 space-y-2.5">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-foreground">
              Explore
            </h3>
            <ul className="space-y-2 text-xs text-foreground-muted">
              <li>
                <Link href="/tours" className="hover:text-foreground">
                  All Tours
                </Link>
              </li>
              <li>
                <Link href="/destinations" className="hover:text-foreground">
                  Destinations
                </Link>
              </li>
              <li>
                <Link href="/planner" className="hover:text-foreground">
                  AI Trip Planner
                </Link>
              </li>
              <li>
                <Link href="/dashboard" className="hover:text-foreground">
                  My Bookings
                </Link>
              </li>
            </ul>
          </div>

          <div className="md:col-span-2 space-y-2.5">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-foreground">
              Account
            </h3>
            <ul className="space-y-2 text-xs text-foreground-muted">
              {user ? (
                <li>
                  <Link href="/profile" className="hover:text-foreground">
                    Profile &amp; Security
                  </Link>
                </li>
              ) : (
                <>
                  <li>
                    <Link href="/sign-in" className="hover:text-foreground">
                      Sign In
                    </Link>
                  </li>
                  <li>
                    <Link href="/sign-up" className="hover:text-foreground">
                      Sign Up
                    </Link>
                  </li>
                </>
              )}
              <li>
                <Link href="/forgot-password" className="hover:text-foreground">
                  Account Help
                </Link>
              </li>
            </ul>
          </div>

          <div className="md:col-span-3 space-y-2.5">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-foreground">
              Pakistan Routes
            </h3>
            <ul className="space-y-2 text-xs text-foreground-muted">
              {[
                { name: "Hunza Valley", q: "hunza" },
                { name: "Skardu & Deosai", q: "skardu" },
                { name: "Swat & Kalam", q: "swat" },
                { name: "Naran & Kaghan", q: "naran" },
              ].map((dest) => (
                <li key={dest.name}>
                  <Link
                    href={`/tours?search=${encodeURIComponent(dest.q)}`}
                    className="inline-flex items-center gap-1 hover:text-accent"
                  >
                    <span>{dest.name}</span>
                    <ArrowUpRight className="h-3 w-3 opacity-60" />
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        </div>

        <div className="mt-8 flex flex-col items-start justify-between gap-3 border-t border-border pt-5 text-xs text-foreground-muted sm:flex-row sm:items-center">
          <p>© {new Date().getFullYear()} RoamWise AI</p>
          <span>Discover Pakistan · Hunza · Skardu · Swat · Lahore · Karachi</span>
        </div>
      </div>
    </footer>
  );
}
