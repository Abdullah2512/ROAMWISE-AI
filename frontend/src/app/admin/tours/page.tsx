"use client";

import React, { useState } from "react";
import Link from "next/link";
import { Pencil, Plus, Search } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { Input, Select } from "@/components/ui/Input";
import { PageHeader } from "@/components/ui/PageHeader";
import { Pagination } from "@/components/ui/Pagination";
import { DashboardSkeleton } from "@/components/ui/Skeleton";
import { EmptyState, ErrorState } from "@/components/ui/StateViews";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { formatPKR } from "@/lib/format";
import { adminService } from "@/lib/services";
import { useApi } from "@/lib/useApi";

const PAGE_SIZE = 20;

export default function AdminToursPage() {
  const [searchDraft, setSearchDraft] = useState("");
  const [search, setSearch] = useState("");
  const [active, setActive] = useState("");
  const [page, setPage] = useState(1);
  const tours = useApi(`admin-tours-${search}-${active}-${page}`, () =>
    adminService.tours({
      page,
      page_size: PAGE_SIZE,
      search: search || undefined,
      is_active: active === "" ? undefined : active === "true",
    })
  );

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Admin"
        title="Tours & departures"
        description="Create tours, publish or hide them, and manage departure dates and seats."
        actions={
          <Link href="/admin/tours/new">
            <Button variant="secondary" size="sm" leftIcon={<Plus className="h-3.5 w-3.5" />}>
              New tour
            </Button>
          </Link>
        }
      />
      <form
        className="flex flex-wrap items-end gap-3"
        onSubmit={(e) => {
          e.preventDefault();
          setSearch(searchDraft.trim());
          setPage(1);
        }}
      >
        <div className="w-full max-w-xs">
          <Input
            id="admin-tour-search"
            label="Search"
            placeholder="Title, destination…"
            maxLength={120}
            value={searchDraft}
            onChange={(e) => setSearchDraft(e.target.value)}
            leftIcon={<Search className="h-4 w-4" />}
          />
        </div>
        <div className="w-40">
          <Select
            id="admin-tour-active"
            label="Visibility"
            value={active}
            onChange={(e) => {
              setActive(e.target.value);
              setPage(1);
            }}
          >
            <option value="">All</option>
            <option value="true">Published</option>
            <option value="false">Hidden</option>
          </Select>
        </div>
        <Button type="submit" variant="outline">Search</Button>
      </form>

      {tours.loading ? (
        <DashboardSkeleton />
      ) : tours.error ? (
        <ErrorState message={tours.error} onRetry={tours.reload} />
      ) : !tours.data || tours.data.items.length === 0 ? (
        <EmptyState title="No tours found" description="Create your first tour to open bookings." />
      ) : (
        <Card padding="none" className="overflow-x-auto">
          <table className="w-full min-w-[720px] text-sm">
            <thead className="border-b border-border bg-surface-muted/60 text-left text-xs uppercase tracking-wider text-foreground-muted">
              <tr>
                <th className="px-4 py-3 font-semibold">Tour</th>
                <th className="px-4 py-3 font-semibold">Destination</th>
                <th className="px-4 py-3 font-semibold">Price</th>
                <th className="px-4 py-3 font-semibold">Days</th>
                <th className="px-4 py-3 font-semibold">Status</th>
                <th className="px-4 py-3" />
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {tours.data.items.map((t) => (
                <tr key={t.id}>
                  <td className="px-4 py-3">
                    <p className="font-medium text-foreground">{t.title}</p>
                    <p className="font-mono text-[11px] text-foreground-muted">/{t.slug}</p>
                  </td>
                  <td className="px-4 py-3">{t.destination}</td>
                  <td className="px-4 py-3 font-mono">{formatPKR(t.price_per_person)}</td>
                  <td className="px-4 py-3">{t.duration_days}</td>
                  <td className="px-4 py-3">
                    <StatusBadge status={t.is_active ? "active" : "inactive"} />
                  </td>
                  <td className="px-4 py-3 text-right">
                    <Link href={`/admin/tours/${t.id}`}>
                      <Button variant="outline" size="sm" leftIcon={<Pencil className="h-3.5 w-3.5" />}>
                        Manage
                      </Button>
                    </Link>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          <div className="px-4 pb-4">
            <Pagination page={page} pageSize={PAGE_SIZE} total={tours.data.total} onChange={setPage} />
          </div>
        </Card>
      )}
    </div>
  );
}
