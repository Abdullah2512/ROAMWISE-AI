"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { ArrowLeft, ExternalLink, Plus, Trash2 } from "lucide-react";
import { TourForm } from "@/components/admin/TourForm";
import { AlertBox } from "@/components/ui/AlertBox";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { Input } from "@/components/ui/Input";
import { Modal } from "@/components/ui/Modal";
import { PageHeader } from "@/components/ui/PageHeader";
import { ItinerarySkeleton } from "@/components/ui/Skeleton";
import { ErrorState } from "@/components/ui/StateViews";
import { useRoamWise } from "@/context/RoamWiseProvider";
import { describeError } from "@/lib/api";
import { addDaysToIsoDate, formatDate, todayIso } from "@/lib/format";
import { adminService } from "@/lib/services";
import { useApi } from "@/lib/useApi";
import type { Departure } from "@/types/api";

function DepartureRow({ departure, onChanged }: { departure: Departure; onChanged: () => void }) {
  const { pushToast } = useRoamWise();
  const [capacity, setCapacity] = useState(String(departure.seat_capacity));
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const run = async (key: string, action: () => Promise<unknown>, message: string) => {
    setBusy(key);
    setError(null);
    try {
      await action();
      pushToast({ variant: "success", title: message });
      onChanged();
    } catch (err) {
      setError(describeError(err));
    } finally {
      setBusy(null);
    }
  };

  const past = departure.departure_date <= todayIso();
  const capacityNum = Number(capacity);
  const capacityValid = Number.isInteger(capacityNum) && capacityNum >= Math.max(1, departure.booked_seats);

  return (
    <div className="space-y-2 py-3">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="text-sm font-medium text-foreground">{formatDate(departure.departure_date)}</p>
          <p className="text-xs text-foreground-muted">
            {departure.booked_seats} booked · {departure.available_seats} available
            {!departure.is_available && " · closed for booking"}
            {past && " · departed"}
          </p>
        </div>
        <div className="flex flex-wrap items-end gap-2">
          <div className="w-24">
            <Input
              id={`cap-${departure.id}`}
              aria-label="Seat capacity"
              type="number"
              min={Math.max(1, departure.booked_seats)}
              value={capacity}
              onChange={(e) => setCapacity(e.target.value)}
              disabled={past}
            />
          </div>
          <Button
            variant="outline"
            size="sm"
            disabled={past || !capacityValid || capacityNum === departure.seat_capacity}
            loading={busy === "cap"}
            onClick={() =>
              run("cap", () => adminService.updateDeparture(departure.id, { seat_capacity: capacityNum }), "Capacity updated")
            }
          >
            Save seats
          </Button>
          <Button
            variant="ghost"
            size="sm"
            disabled={past}
            loading={busy === "toggle"}
            onClick={() =>
              run(
                "toggle",
                () => adminService.updateDeparture(departure.id, { is_available: !departure.is_available }),
                departure.is_available ? "Departure closed" : "Departure reopened"
              )
            }
          >
            {departure.is_available ? "Close" : "Reopen"}
          </Button>
          <Button
            variant="danger"
            size="sm"
            disabled={departure.booked_seats > 0}
            loading={busy === "delete"}
            onClick={() => run("delete", () => adminService.deleteDeparture(departure.id), "Departure deleted")}
            aria-label="Delete departure"
          >
            <Trash2 className="h-3.5 w-3.5" />
          </Button>
        </div>
      </div>
      {!capacityValid && !past && (
        <p className="text-xs text-coral">Capacity must be at least {Math.max(1, departure.booked_seats)}.</p>
      )}
      {error && <p className="text-xs font-medium text-coral">{error}</p>}
    </div>
  );
}

export default function AdminTourPage() {
  const { id } = useParams<{ id: string }>();
  const tourId = Number(id);
  const router = useRouter();
  const { pushToast } = useRoamWise();
  const tour = useApi(Number.isInteger(tourId) ? `admin-tour-${tourId}` : null, () => adminService.tour(tourId));
  const departures = useApi(Number.isInteger(tourId) ? `admin-departures-${tourId}` : null, () =>
    adminService.departures({ tour_id: tourId })
  );

  const [newDate, setNewDate] = useState(addDaysToIsoDate(todayIso(), 30));
  const [newCapacity, setNewCapacity] = useState("18");
  const [depError, setDepError] = useState<string | null>(null);
  const [adding, setAdding] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);

  if (tour.loading) return <ItinerarySkeleton />;
  if (tour.error || !tour.data) {
    return <ErrorState message={tour.error ?? "Tour not found."} onRetry={tour.reload} />;
  }
  const t = tour.data;

  const addDeparture = async (e: React.FormEvent) => {
    e.preventDefault();
    setDepError(null);
    const capacity = Number(newCapacity);
    if (!newDate || newDate <= todayIso()) return setDepError("Choose a future date.");
    if (!Number.isInteger(capacity) || capacity < 1) return setDepError("Capacity must be a whole number above 0.");
    if (!t.is_active) return setDepError("Publish the tour before adding departures.");
    setAdding(true);
    try {
      await adminService.createDeparture(t.id, { departure_date: newDate, seat_capacity: capacity, is_available: true });
      pushToast({ variant: "success", title: "Departure added" });
      departures.reload();
    } catch (err) {
      setDepError(describeError(err));
    } finally {
      setAdding(false);
    }
  };

  const deleteTour = async () => {
    setDeleting(true);
    setDeleteError(null);
    try {
      await adminService.deleteTour(t.id);
      pushToast({ variant: "success", title: "Tour deleted" });
      router.push("/admin/tours");
    } catch (err) {
      setDeleteError(describeError(err));
      setDeleting(false);
    }
  };

  return (
    <div className="space-y-6">
      <Link href="/admin/tours" className="inline-flex items-center gap-2 text-xs font-semibold text-foreground-muted hover:text-foreground">
        <ArrowLeft className="h-4 w-4" /> All tours
      </Link>
      <PageHeader
        eyebrow="Admin"
        title={t.title}
        description={t.is_active ? "Published in the marketplace." : "Hidden from customers."}
        actions={
          <>
            {t.is_active && (
              <Link href={`/tours/${t.id}`} target="_blank">
                <Button variant="outline" size="sm" leftIcon={<ExternalLink className="h-3.5 w-3.5" />}>
                  View live
                </Button>
              </Link>
            )}
            <Button variant="danger" size="sm" onClick={() => setConfirmDelete(true)}>
              Delete tour
            </Button>
          </>
        }
      />

      <div className="grid grid-cols-1 gap-6 xl:grid-cols-5">
        <div className="xl:col-span-3">
          <TourForm
            key={t.id}
            initial={t}
            submitLabel="Save changes"
            onSubmit={async (payload) => {
              const updated = await adminService.updateTour(t.id, payload);
              tour.setData(updated);
              pushToast({ variant: "success", title: "Tour saved" });
            }}
          />
        </div>
        <div className="xl:col-span-2">
          <Card className="space-y-4">
            <h2 className="text-base font-semibold text-foreground">Departures</h2>
            <form onSubmit={addDeparture} className="flex flex-wrap items-end gap-2">
              <div className="flex-1">
                <Input id="dep-date" label="Date" type="date" min={addDaysToIsoDate(todayIso(), 1)} value={newDate} onChange={(e) => setNewDate(e.target.value)} />
              </div>
              <div className="w-24">
                <Input id="dep-cap" label="Seats" type="number" min={1} value={newCapacity} onChange={(e) => setNewCapacity(e.target.value)} />
              </div>
              <Button type="submit" variant="secondary" loading={adding} leftIcon={<Plus className="h-3.5 w-3.5" />}>
                Add
              </Button>
            </form>
            {depError && <p className="text-xs font-medium text-coral">{depError}</p>}
            {departures.loading ? (
              <p className="text-sm text-foreground-muted">Loading departures…</p>
            ) : departures.error ? (
              <ErrorState message={departures.error} onRetry={departures.reload} />
            ) : departures.data && departures.data.items.length > 0 ? (
              <div className="divide-y divide-border">
                {departures.data.items.map((d) => (
                  <DepartureRow key={`${d.id}-${d.seat_capacity}-${d.is_available}`} departure={d} onChanged={departures.reload} />
                ))}
              </div>
            ) : (
              <p className="text-sm text-foreground-muted">No departures yet. Customers can&apos;t book until you add one.</p>
            )}
          </Card>
        </div>
      </div>

      <Modal open={confirmDelete} onClose={() => setConfirmDelete(false)} title="Delete this tour?" description="Tours with bookings cannot be deleted; hide them instead.">
        {deleteError && <div className="mb-4"><AlertBox title="Not deleted">{deleteError}</AlertBox></div>}
        <div className="flex justify-end gap-2">
          <Button variant="ghost" onClick={() => setConfirmDelete(false)}>Keep tour</Button>
          <Button variant="danger" loading={deleting} onClick={deleteTour}>Delete permanently</Button>
        </div>
      </Modal>
    </div>
  );
}
