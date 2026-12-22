import type { User } from "@/types/api";

/** Only allow same-site relative redirects (prevents open redirects). */
export function safeNextPath(next: string | null): string | null {
  if (!next || !next.startsWith("/") || next.startsWith("//")) return null;
  return next;
}

export function homeFor(user: User): string {
  return user.role === "admin" ? "/admin" : "/dashboard";
}
