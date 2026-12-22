"use client";

import React, { useEffect } from "react";
import { usePathname, useRouter } from "next/navigation";
import { useRoamWise } from "@/context/RoamWiseProvider";
import { DashboardSkeleton } from "@/components/ui/Skeleton";
import type { UserRole } from "@/types/api";

/**
 * Client-side route guard. Unauthenticated visitors go to sign-in (and come
 * back afterwards); users with the wrong role go to their own home page.
 * The API enforces the same rules server-side on every request.
 */
export function RequireAuth({
  role,
  children,
}: {
  role?: UserRole;
  children: React.ReactNode;
}) {
  const { sessionStatus, user } = useRoamWise();
  const router = useRouter();
  const pathname = usePathname();

  const wrongRole = user !== null && role !== undefined && user.role !== role;

  useEffect(() => {
    if (sessionStatus === "anonymous") {
      router.replace(`/sign-in?next=${encodeURIComponent(pathname)}`);
    } else if (wrongRole) {
      router.replace(user?.role === "admin" ? "/admin" : "/dashboard");
    }
  }, [sessionStatus, wrongRole, user, router, pathname]);

  if (sessionStatus !== "authenticated" || wrongRole) {
    return <DashboardSkeleton />;
  }
  return <>{children}</>;
}
