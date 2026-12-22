"use client";

import React, { useState } from "react";
import Link from "next/link";
import { ArrowRight, CalendarDays, Sparkles, Users } from "lucide-react";
import { RequireAuth } from "@/components/auth/RequireAuth";
import { CustomerNav } from "@/components/dashboard/CustomerNav";
import { AppShell } from "@/components/layout/AppShell";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { DestinationArtwork } from "@/components/ui/DestinationArtwork";
import { PageHeader } from "@/components/ui/PageHeader";
import { Pagination } from "@/components/ui/Pagination";
import { DashboardSkeleton } from "@/components/ui/Skeleton";
import { EmptyState, ErrorState } from "@/components/ui/StateViews";
import { artworkSlugFor } from "@/lib/destinations";
import { formatDate, formatPKR } from "@/lib/format";
import { plannerService } from "@/lib/services";
import { useApi } from "@/lib/useApi";

const PAGE_SIZE = 9;

function Trips() {
  const [page, setPage] = useState(1);
  const plans = useApi(`plans-${page}`, () => plannerService.list({ page, page_size: PAGE_SIZE }));

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="AI Travel Planner"
        title="My saved plans"
        description="Itineraries generated for you by the AI planner."
        actions={
          <Link href="/planner">
            <Button variant="secondary" size="sm" leftIcon={<Sparkles className="h-3.5 w-3.5" />}>
              New plan
            </Button>
          </Link>
        }
      />
      <CustomerNav />
      {plans.loading ? (
        <DashboardSkeleton />
      ) : plans.error ? (
        <ErrorState message={plans.error} onRetry={plans.reload} />
      ) : !plans.data || plans.data.items.length === 0 ? (
        <EmptyState
          icon={<Sparkles className="h-7 w-7" />}
          title="No plans yet"
          description="Generate your first AI itinerary from your budget, dates and interests."
          secondaryAction={
            <Link href="/planner">
              <Button variant="primary">Open the planner</Button>
            </Link>
          }
        />
      ) : (
        <>
          <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {plans.data.items.map((plan) => (
              <Card key={plan.id} hoverable padding="none" className="group flex flex-col overflow-hidden">
                <DestinationArtwork
                  slug={artworkSlugFor(plan.itinerary.destination)}
                  label={plan.itinerary.destination}
                  alt={plan.title}
                  className="h-40 w-full"
                />
                <div className="flex flex-1 flex-col justify-between gap-4 p-5">
                  <div>
                    <h3 className="font-semibold text-foreground">{plan.title}</h3>
                    <div className="mt-2 flex flex-wrap gap-3 text-xs text-foreground-muted">
                      <span className="inline-flex items-center gap-1">
                        <CalendarDays className="h-3.5 w-3.5 text-accent" />
                        {formatDate(plan.itinerary.start_date)} · {plan.itinerary.duration_days}d
                      </span>
                      <span className="inline-flex items-center gap-1">
                        <Users className="h-3.5 w-3.5 text-accent" />
                        {plan.itinerary.travelers}
                      </span>
                    </div>
                  </div>
                  <div className="flex items-center justify-between border-t border-border pt-3">
                    <span className="font-mono text-sm font-semibold">
                      {formatPKR(plan.itinerary.estimated_total_pkr)}
                    </span>
                    <Link href={`/trips/${plan.id}`}>
                      <Button variant="outline" size="sm" rightIcon={<ArrowRight className="h-3.5 w-3.5" />}>
                        Open
                      </Button>
                    </Link>
                  </div>
                </div>
              </Card>
            ))}
          </div>
          <Pagination page={page} pageSize={PAGE_SIZE} total={plans.data.total} onChange={setPage} />
        </>
      )}
    </div>
  );
}

export default function TripsPage() {
  return (
    <AppShell>
      <RequireAuth role="customer">
        <Trips />
      </RequireAuth>
    </AppShell>
  );
}
