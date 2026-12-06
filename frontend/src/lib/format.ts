import type { CurrencyCode, ItineraryDay, Trip } from "@/types/travel";

const CURRENCY_SYMBOLS: Record<CurrencyCode, string> = {
  PKR: "Rs ",
  USD: "$",
  EUR: "€",
  GBP: "£",
  JPY: "¥",
};

export function formatCurrency(
  amount: number,
  currency: CurrencyCode = "PKR"
): string {
  const symbol = CURRENCY_SYMBOLS[currency] ?? "Rs ";
  const rounded = Math.round(amount);
  return `${symbol}${rounded.toLocaleString("en-US")}`;
}

export function formatDateRange(startDate: string, endDate: string): string {
  const start = parseIsoDate(startDate);
  const end = parseIsoDate(endDate);
  if (!start || !end) return `${startDate} – ${endDate}`;

  const sameMonth =
    start.getMonth() === end.getMonth() &&
    start.getFullYear() === end.getFullYear();

  const startStr = start.toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
  });
  const endStr = sameMonth
    ? end.toLocaleDateString("en-US", { day: "numeric", year: "numeric" })
    : end.toLocaleDateString("en-US", {
        month: "short",
        day: "numeric",
        year: "numeric",
      });

  return `${startStr} – ${endStr}`;
}

export function formatShortDate(dateStr: string): string {
  const parsed = parseIsoDate(dateStr);
  if (!parsed) return dateStr;
  return parsed.toLocaleDateString("en-US", {
    weekday: "short",
    month: "short",
    day: "numeric",
  });
}

export function parseIsoDate(dateStr: string): Date | null {
  if (!dateStr) return null;
  const parts = dateStr.split("-").map(Number);
  if (parts.length !== 3 || parts.some(Number.isNaN)) return null;
  return new Date(parts[0], parts[1] - 1, parts[2]);
}

export function calculateTripDays(startDate: string, endDate: string): number {
  const start = parseIsoDate(startDate);
  const end = parseIsoDate(endDate);
  if (!start || !end) return 1;
  const diffMs = end.getTime() - start.getTime();
  const days = Math.floor(diffMs / (1000 * 60 * 60 * 24)) + 1;
  return Math.max(1, days);
}

export function addDaysToIsoDate(dateStr: string, daysToAdd: number): string {
  const base = parseIsoDate(dateStr) ?? new Date();
  const next = new Date(base);
  next.setDate(next.getDate() + daysToAdd);
  const yyyy = next.getFullYear();
  const mm = String(next.getMonth() + 1).padStart(2, "0");
  const dd = String(next.getDate()).padStart(2, "0");
  return `${yyyy}-${mm}-${dd}`;
}

export function getDayTotalCost(day: ItineraryDay): number {
  return day.activities.reduce((sum, act) => sum + (act.cost || 0), 0);
}

export function getTripTotalCost(trip: Trip): number {
  return trip.days.reduce((sum, day) => sum + getDayTotalCost(day), 0);
}

export function getTripActivityCount(trip: Trip): number {
  return trip.days.reduce((sum, day) => sum + day.activities.length, 0);
}

export function formatDuration(minutes: number): string {
  if (minutes < 60) return `${minutes}m`;
  const hrs = Math.floor(minutes / 60);
  const mins = minutes % 60;
  return mins > 0 ? `${hrs}h ${mins}m` : `${hrs}h`;
}
