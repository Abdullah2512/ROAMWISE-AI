"use client";

import React, { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Compass,
  LayoutDashboard,
  MapPin,
  Menu,
  Plus,
  Settings,
  User,
  X,
} from "lucide-react";
import { useRoamWise } from "@/context/RoamWiseProvider";
import { Button } from "@/components/ui/Button";

const NAV_LINKS = [
  { href: "/", label: "Explore", icon: Compass },
  { href: "/dashboard", label: "Dashboard", icon: LayoutDashboard },
  { href: "/planner", label: "Trip Planner", icon: MapPin },
  { href: "/profile", label: "Profile & Settings", icon: Settings },
];

export function Navbar() {
  const pathname = usePathname();
  const { isAuthenticated, user, backendStatus } = useRoamWise();
  const [mobileOpen, setMobileOpen] = useState(false);

  const isActive = (href: string) => {
    if (href === "/") return pathname === "/";
    return pathname.startsWith(href);
  };

  const dotColor =
    backendStatus === "connected"
      ? "bg-emerald-500"
      : backendStatus === "checking"
        ? "bg-amber animate-pulse"
        : "bg-coral";

  return (
    <header className="no-print sticky top-0 z-40 border-b border-border/80 bg-background/85 backdrop-blur-md">
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4 sm:px-6 lg:px-8">
        {/* Brand */}
        <Link
          href="/"
          className="group flex items-center gap-2.5 focus:outline-none"
        >
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-foreground text-white shadow-sm transition-transform duration-200 group-hover:scale-105">
            <Compass className="h-4.5 w-4.5 text-amber" />
          </div>
          <div className="flex flex-col">
            <span className="text-base font-bold tracking-tight text-foreground leading-none">
              RoamWise<span className="text-accent">.ai</span>
            </span>
            <span className="mt-0.5 flex items-center gap-1.5 text-[10px] font-medium uppercase tracking-widest text-foreground-muted">
              <span className={`h-1.5 w-1.5 rounded-full ${dotColor}`} />
              Route Studio
            </span>
          </div>
        </Link>

        {/* Desktop Links */}
        <nav
          aria-label="Main navigation"
          className="hidden items-center gap-1 md:flex"
        >
          {NAV_LINKS.map((item) => {
            const active = isActive(item.href);
            return (
              <Link
                key={item.href}
                href={item.href}
                className={`rounded-xl px-3.5 py-2 text-sm font-medium transition ${
                  active
                    ? "bg-surface text-foreground shadow-xs ring-1 ring-border"
                    : "text-foreground-muted hover:bg-surface-muted/70 hover:text-foreground"
                }`}
              >
                {item.label}
              </Link>
            );
          })}
        </nav>

        {/* Right Actions */}
        <div className="hidden items-center gap-2.5 md:flex">
          <Link href="/planner">
            <Button
              variant="secondary"
              size="sm"
              leftIcon={<Plus className="h-3.5 w-3.5" />}
            >
              Plan Trip
            </Button>
          </Link>
          {isAuthenticated ? (
            <Link
              href="/profile"
              className="flex items-center gap-2 rounded-xl border border-border bg-surface px-2.5 py-1.5 text-xs font-medium text-foreground transition hover:border-foreground/25 hover:bg-surface-muted/40"
            >
              <span className="flex h-6 w-6 items-center justify-center rounded-lg bg-accent/15 font-mono text-[11px] font-semibold text-accent">
                {user.avatarInitials}
              </span>
              <span className="max-w-[110px] truncate">{user.fullName}</span>
            </Link>
          ) : (
            <Link href="/sign-in">
              <Button
                variant="outline"
                size="sm"
                leftIcon={<User className="h-3.5 w-3.5" />}
              >
                Sign In
              </Button>
            </Link>
          )}
        </div>

        {/* Mobile Menu Button */}
        <button
          type="button"
          onClick={() => setMobileOpen((prev) => !prev)}
          className="inline-flex h-10 w-10 items-center justify-center rounded-xl border border-border bg-surface text-foreground md:hidden"
          aria-label={mobileOpen ? "Close menu" : "Open menu"}
          aria-expanded={mobileOpen}
        >
          {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
        </button>
      </div>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="border-t border-border bg-surface px-4 pb-5 pt-3 md:hidden">
          <nav className="flex flex-col gap-1">
            {NAV_LINKS.map((item) => {
              const Icon = item.icon;
              const active = isActive(item.href);
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  onClick={() => setMobileOpen(false)}
                  className={`flex items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-medium transition ${
                    active
                      ? "bg-accent/10 text-accent"
                      : "text-foreground-muted hover:bg-surface-muted hover:text-foreground"
                  }`}
                >
                  <Icon className="h-4 w-4" />
                  {item.label}
                </Link>
              );
            })}
          </nav>

          <div className="mt-4 flex flex-col gap-2 border-t border-border pt-4">
            <Link href="/planner" onClick={() => setMobileOpen(false)}>
              <Button
                variant="secondary"
                className="w-full"
                leftIcon={<Plus className="h-4 w-4" />}
              >
                New Trip Itinerary
              </Button>
            </Link>
            {isAuthenticated ? (
              <Link
                href="/profile"
                onClick={() => setMobileOpen(false)}
                className="flex items-center justify-between rounded-xl border border-border px-3.5 py-2.5 text-sm font-medium text-foreground"
              >
                <span>{user.fullName}</span>
                <span className="text-xs text-foreground-muted">Profile</span>
              </Link>
            ) : (
              <Link href="/sign-in" onClick={() => setMobileOpen(false)}>
                <Button variant="outline" className="w-full">
                  Sign In
                </Button>
              </Link>
            )}
          </div>
        </div>
      )}
    </header>
  );
}
