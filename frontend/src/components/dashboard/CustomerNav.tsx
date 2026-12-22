"use client";

import React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { CreditCard, LayoutDashboard, MapPin, UserCog } from "lucide-react";

const LINKS = [
  { href: "/dashboard", label: "Bookings", icon: LayoutDashboard, exact: true },
  { href: "/dashboard/payments", label: "Payments", icon: CreditCard },
  { href: "/trips", label: "AI Plans", icon: MapPin },
  { href: "/profile", label: "Profile", icon: UserCog },
];

export function CustomerNav() {
  const pathname = usePathname();
  return (
    <nav className="no-print flex gap-1.5 overflow-x-auto rounded-2xl border border-border bg-surface p-1.5">
      {LINKS.map(({ href, label, icon: Icon, exact }) => {
        const active = exact
          ? pathname === href || pathname.startsWith("/dashboard/bookings")
          : pathname === href || pathname.startsWith(`${href}/`);
        return (
          <Link
            key={href}
            href={href}
            className={`inline-flex shrink-0 items-center gap-2 rounded-xl px-3.5 py-2 text-sm font-medium transition ${
              active
                ? "bg-foreground text-white"
                : "text-foreground-muted hover:bg-surface-muted hover:text-foreground"
            }`}
          >
            <Icon className="h-4 w-4" />
            {label}
          </Link>
        );
      })}
    </nav>
  );
}
