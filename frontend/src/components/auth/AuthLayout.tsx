import React from "react";
import Link from "next/link";
import { ArrowLeft, Compass, MapPin } from "lucide-react";
import { DestinationArtwork } from "@/components/ui/DestinationArtwork";

interface AuthLayoutProps {
  title: string;
  subtitle: string;
  children: React.ReactNode;
  footer?: React.ReactNode;
}

export function AuthLayout({
  title,
  subtitle,
  children,
  footer,
}: AuthLayoutProps) {
  return (
    <div className="min-h-screen grid grid-cols-1 lg:grid-cols-12 bg-background">
      {/* Left Showcase (Desktop) */}
      <div className="relative hidden lg:col-span-5 lg:flex flex-col justify-between overflow-hidden bg-foreground p-10 text-white">
        <div className="absolute inset-0 opacity-75">
          <DestinationArtwork slug="hunza" className="h-full w-full" />
        </div>
        <div
          aria-hidden="true"
          className="absolute inset-0 bg-gradient-to-t from-foreground via-foreground/65 to-foreground/30"
        />

        <div className="relative z-10">
          <Link href="/" className="inline-flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-white/10 backdrop-blur-sm">
              <Compass className="h-4.5 w-4.5 text-amber" />
            </div>
            <span className="text-lg font-bold tracking-tight">
              RoamWise<span className="text-amber">.ai</span>
            </span>
          </Link>
        </div>

        <div className="relative z-10 space-y-4">
          <div className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/10 px-3 py-1 text-xs backdrop-blur-sm">
            <MapPin className="h-3.5 w-3.5 text-amber" />
            <span>Hunza · Skardu · Swat · Lahore · Karachi</span>
          </div>
          <p className="font-serif text-3xl italic leading-snug text-white">
            “Plan routes across Pakistan’s valleys and heritage cities with clarity.”
          </p>
        </div>
      </div>

      {/* Right Form Panel */}
      <div className="lg:col-span-7 flex flex-col justify-between px-4 py-6 sm:px-8 lg:px-16">
        <div className="flex items-center justify-between">
          <Link
            href="/"
            className="inline-flex items-center gap-2 text-xs font-semibold text-foreground-muted transition hover:text-foreground"
          >
            <ArrowLeft className="h-4 w-4" />
            Home
          </Link>
          <Link
            href="/dashboard"
            className="text-xs font-medium text-accent hover:underline"
          >
            Dashboard →
          </Link>
        </div>

        <div className="mx-auto my-8 w-full max-w-md space-y-6">
          <div className="space-y-1.5">
            <h1 className="text-2xl font-bold tracking-tight text-foreground sm:text-3xl">
              {title}
            </h1>
            <p className="text-sm text-foreground-muted">{subtitle}</p>
          </div>

          {children}

          {footer && (
            <div className="border-t border-border pt-4 text-center text-sm text-foreground-muted">
              {footer}
            </div>
          )}
        </div>

        <p className="text-center text-xs text-foreground-muted">
          © {new Date().getFullYear()} RoamWise AI
        </p>
      </div>
    </div>
  );
}
