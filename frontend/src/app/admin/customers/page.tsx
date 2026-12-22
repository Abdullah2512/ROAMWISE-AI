"use client";

import React, { useState } from "react";
import Link from "next/link";
import { Search } from "lucide-react";
import { AlertBox } from "@/components/ui/AlertBox";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { Input, Select } from "@/components/ui/Input";
import { Modal } from "@/components/ui/Modal";
import { PageHeader } from "@/components/ui/PageHeader";
import { Pagination } from "@/components/ui/Pagination";
import { DashboardSkeleton } from "@/components/ui/Skeleton";
import { EmptyState, ErrorState } from "@/components/ui/StateViews";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { useRoamWise } from "@/context/RoamWiseProvider";
import { describeError } from "@/lib/api";
import { formatDate } from "@/lib/format";
import { adminService } from "@/lib/services";
import { useApi } from "@/lib/useApi";
import type { AdminCustomer } from "@/types/api";

const PAGE_SIZE = 20;

function EditCustomer({ customer, onDone }: { customer: AdminCustomer; onDone: () => void }) {
  const { pushToast } = useRoamWise();
  const [fullName, setFullName] = useState(customer.full_name);
  const [email, setEmail] = useState(customer.email);
  const [isActive, setIsActive] = useState(customer.is_active);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!fullName.trim() || fullName.trim().length > 100) return setError("Name must be 1–100 characters.");
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) return setError("Enter a valid email address.");
    const patch: { full_name?: string; email?: string; is_active?: boolean } = {};
    if (fullName.trim() !== customer.full_name) patch.full_name = fullName.trim();
    if (email.trim().toLowerCase() !== customer.email) patch.email = email.trim();
    if (isActive !== customer.is_active) patch.is_active = isActive;
    if (!Object.keys(patch).length) return onDone();
    setSaving(true);
    try {
      await adminService.updateCustomer(customer.id, patch);
      pushToast({ variant: "success", title: "Customer updated" });
      onDone();
    } catch (err) {
      setError(describeError(err));
      setSaving(false);
    }
  };

  return (
    <form onSubmit={save} className="space-y-4" noValidate>
      {error && <AlertBox title="Not saved">{error}</AlertBox>}
      <Input id="cust-name" label="Full name" value={fullName} onChange={(e) => setFullName(e.target.value)} />
      <Input id="cust-email" label="Email" type="email" value={email} onChange={(e) => setEmail(e.target.value)} />
      <label className="inline-flex items-center gap-2.5 text-sm cursor-pointer">
        <input type="checkbox" checked={isActive} onChange={(e) => setIsActive(e.target.checked)} className="h-4 w-4 rounded border-border accent-accent" />
        Account active (inactive customers cannot sign in; their history is kept)
      </label>
      <div className="flex justify-end gap-2">
        <Button variant="ghost" onClick={onDone}>Cancel</Button>
        <Button type="submit" variant="secondary" loading={saving}>Save</Button>
      </div>
    </form>
  );
}

export default function AdminCustomersPage() {
  const [searchDraft, setSearchDraft] = useState("");
  const [search, setSearch] = useState("");
  const [active, setActive] = useState("");
  const [page, setPage] = useState(1);
  const [editing, setEditing] = useState<AdminCustomer | null>(null);
  const customers = useApi(`admin-customers-${search}-${active}-${page}`, () =>
    adminService.customers({
      page,
      page_size: PAGE_SIZE,
      search: search || undefined,
      is_active: active === "" ? undefined : active === "true",
    })
  );

  return (
    <div className="space-y-6">
      <PageHeader eyebrow="Admin" title="Customers" description="Search customers, update their details, or deactivate accounts." />
      <form
        className="flex flex-wrap items-end gap-3"
        onSubmit={(e) => {
          e.preventDefault();
          setSearch(searchDraft.trim());
          setPage(1);
        }}
      >
        <div className="w-full max-w-xs">
          <Input id="cust-search" label="Search" placeholder="Name or email" maxLength={100} value={searchDraft} onChange={(e) => setSearchDraft(e.target.value)} leftIcon={<Search className="h-4 w-4" />} />
        </div>
        <div className="w-40">
          <Select id="cust-active" label="Account" value={active} onChange={(e) => { setActive(e.target.value); setPage(1); }}>
            <option value="">All</option>
            <option value="true">Active</option>
            <option value="false">Inactive</option>
          </Select>
        </div>
        <Button type="submit" variant="outline">Search</Button>
      </form>

      {customers.loading ? (
        <DashboardSkeleton />
      ) : customers.error ? (
        <ErrorState message={customers.error} onRetry={customers.reload} />
      ) : !customers.data || customers.data.items.length === 0 ? (
        <EmptyState title="No customers found" description="Customers appear here after they register." />
      ) : (
        <Card padding="none" className="overflow-x-auto">
          <table className="w-full min-w-[680px] text-sm">
            <thead className="border-b border-border bg-surface-muted/60 text-left text-xs uppercase tracking-wider text-foreground-muted">
              <tr>
                <th className="px-4 py-3 font-semibold">Name</th>
                <th className="px-4 py-3 font-semibold">Email</th>
                <th className="px-4 py-3 font-semibold">Joined</th>
                <th className="px-4 py-3 font-semibold">Account</th>
                <th className="px-4 py-3" />
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {customers.data.items.map((c) => (
                <tr key={c.id}>
                  <td className="px-4 py-3 font-medium text-foreground">{c.full_name}</td>
                  <td className="px-4 py-3 text-foreground-muted">{c.email}</td>
                  <td className="px-4 py-3 text-xs">{formatDate(c.created_at)}</td>
                  <td className="px-4 py-3"><StatusBadge status={c.is_active ? "active" : "inactive"} /></td>
                  <td className="px-4 py-3">
                    <div className="flex justify-end gap-2">
                      <Link href={`/admin/bookings?user_id=${c.id}`}>
                        <Button variant="ghost" size="sm">Bookings</Button>
                      </Link>
                      <Button variant="outline" size="sm" onClick={() => setEditing(c)}>Edit</Button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          <div className="px-4 pb-4">
            <Pagination page={page} pageSize={PAGE_SIZE} total={customers.data.total} onChange={setPage} />
          </div>
        </Card>
      )}

      <Modal open={editing !== null} onClose={() => setEditing(null)} title="Edit customer">
        {editing && (
          <EditCustomer
            key={editing.id}
            customer={editing}
            onDone={() => {
              setEditing(null);
              customers.reload();
            }}
          />
        )}
      </Modal>
    </div>
  );
}
