"use client";

import React, { useState } from "react";
import { Modal } from "@/components/ui/Modal";
import { Input, Select, Textarea } from "@/components/ui/Input";
import { Button } from "@/components/ui/Button";
import type {
  ActivityCategory,
  ActivityItem,
  TransitMode,
} from "@/types/travel";

interface ActivityModalProps {
  open: boolean;
  onClose: () => void;
  initialActivity: ActivityItem | null;
  currency: string;
  onSave: (activity: ActivityItem) => void;
}

const CATEGORIES: { value: ActivityCategory; label: string }[] = [
  { value: "sightseeing", label: "Sightseeing" },
  { value: "dining", label: "Dining & Café" },
  { value: "culture", label: "Culture & Museum" },
  { value: "nature", label: "Nature & Trail" },
  { value: "stay", label: "Stay & Check-in" },
  { value: "transit", label: "Transit & Transfer" },
  { value: "wellness", label: "Wellness & Spa" },
  { value: "shopping", label: "Markets & Craft" },
];

const TRANSIT_MODES: { value: TransitMode; label: string }[] = [
  { value: "walk", label: "Walk" },
  { value: "metro", label: "Metro / Tram" },
  { value: "train", label: "Rail / Train" },
  { value: "taxi", label: "Taxi / Rideshare" },
  { value: "ferry", label: "Ferry / Boat" },
  { value: "flight", label: "Flight" },
];

function ActivityForm({
  initialActivity,
  currency,
  onClose,
  onSave,
}: Omit<ActivityModalProps, "open">) {
  const [time, setTime] = useState(initialActivity?.time ?? "10:00");
  const [title, setTitle] = useState(initialActivity?.title ?? "");
  const [category, setCategory] = useState<ActivityCategory>(
    initialActivity?.category ?? "sightseeing"
  );
  const [location, setLocation] = useState(initialActivity?.location ?? "");
  const [durationMinutes, setDurationMinutes] = useState(
    initialActivity?.durationMinutes ?? 90
  );
  const [cost, setCost] = useState(initialActivity?.cost ?? 0);
  const [booked, setBooked] = useState(initialActivity?.booked ?? false);
  const [notes, setNotes] = useState(initialActivity?.notes ?? "");

  const [includeTransit, setIncludeTransit] = useState(
    Boolean(initialActivity?.transitToNext)
  );
  const [transitMode, setTransitMode] = useState<TransitMode>(
    initialActivity?.transitToNext?.mode ?? "walk"
  );
  const [transitMinutes, setTransitMinutes] = useState(
    initialActivity?.transitToNext?.durationMinutes ?? 15
  );
  const [transitDistance, setTransitDistance] = useState(
    initialActivity?.transitToNext?.distanceLabel ?? "1.0 km"
  );
  const [transitHint, setTransitHint] = useState(
    initialActivity?.transitToNext?.routeHint ?? ""
  );

  const [error, setError] = useState("");

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !location.trim()) {
      setError("Please provide both an activity title and location.");
      return;
    }

    const nextActivity: ActivityItem = {
      id: initialActivity?.id ?? `act-${Date.now()}`,
      time: time || "10:00",
      title: title.trim(),
      category,
      location: location.trim(),
      durationMinutes: Math.max(10, Number(durationMinutes) || 60),
      cost: Math.max(0, Number(cost) || 0),
      booked,
      notes: notes.trim() || undefined,
      transitToNext: includeTransit
        ? {
            mode: transitMode,
            durationMinutes: Math.max(1, Number(transitMinutes) || 10),
            distanceLabel: transitDistance.trim() || "1.0 km",
            routeHint: transitHint.trim() || "Proceed to next stop",
          }
        : undefined,
    };

    onSave(nextActivity);
    onClose();
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      {error && (
        <p className="rounded-xl border border-coral/25 bg-coral/10 px-3 py-2 text-xs font-medium text-coral">
          {error}
        </p>
      )}

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <Input
          id="act-time"
          label="Start Time"
          type="time"
          value={time}
          onChange={(e) => setTime(e.target.value)}
        />
        <div className="sm:col-span-2">
          <Select
            id="act-category"
            label="Category"
            value={category}
            onChange={(e) => setCategory(e.target.value as ActivityCategory)}
          >
            {CATEGORIES.map((c) => (
              <option key={c.value} value={c.value}>
                {c.label}
              </option>
            ))}
          </Select>
        </div>
      </div>

      <Input
        id="act-title"
        label="Activity Title"
        placeholder="e.g., Morning Coffee at Kurasu"
        value={title}
        onChange={(e) => setTitle(e.target.value)}
      />

      <Input
        id="act-location"
        label="Neighborhood / Address"
        placeholder="e.g., Sakyo Ward, Kyoto"
        value={location}
        onChange={(e) => setLocation(e.target.value)}
      />

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <Input
          id="act-duration"
          label="Duration (Minutes)"
          type="number"
          min={10}
          step={5}
          value={durationMinutes}
          onChange={(e) => setDurationMinutes(Number(e.target.value))}
        />
        <Input
          id="act-cost"
          label={`Estimated Cost (${currency})`}
          type="number"
          min={0}
          step={1}
          value={cost}
          onChange={(e) => setCost(Number(e.target.value))}
        />
      </div>

      <label className="inline-flex items-center gap-2.5 text-xs font-medium text-foreground cursor-pointer">
        <input
          type="checkbox"
          checked={booked}
          onChange={(e) => setBooked(e.target.checked)}
          className="h-4 w-4 rounded border-border accent-accent"
        />
        Mark as already booked / confirmed
      </label>

      <Textarea
        id="act-notes"
        label="Notes & Reservation Details"
        placeholder="Confirmation code, dress code, or local tips..."
        value={notes}
        onChange={(e) => setNotes(e.target.value)}
      />

      {/* Optional Transit Leg Editor */}
      <div className="rounded-2xl border border-border bg-background/70 p-4 space-y-3">
        <label className="inline-flex items-center gap-2.5 text-xs font-semibold text-foreground cursor-pointer">
          <input
            type="checkbox"
            checked={includeTransit}
            onChange={(e) => setIncludeTransit(e.target.checked)}
            className="h-4 w-4 rounded border-border accent-accent"
          />
          Include transit route leg to the next activity
        </label>

        {includeTransit && (
          <div className="grid grid-cols-1 gap-3 pt-1 sm:grid-cols-3">
            <Select
              id="transit-mode"
              label="Mode"
              value={transitMode}
              onChange={(e) => setTransitMode(e.target.value as TransitMode)}
            >
              {TRANSIT_MODES.map((m) => (
                <option key={m.value} value={m.value}>
                  {m.label}
                </option>
              ))}
            </Select>
            <Input
              id="transit-duration"
              label="Minutes"
              type="number"
              min={1}
              value={transitMinutes}
              onChange={(e) => setTransitMinutes(Number(e.target.value))}
            />
            <Input
              id="transit-distance"
              label="Distance"
              placeholder="1.2 km"
              value={transitDistance}
              onChange={(e) => setTransitDistance(e.target.value)}
            />
            <div className="sm:col-span-3">
              <Input
                id="transit-hint"
                label="Route Hint"
                placeholder="e.g., Tozai Line from Keage to Karasuma Oike"
                value={transitHint}
                onChange={(e) => setTransitHint(e.target.value)}
              />
            </div>
          </div>
        )}
      </div>

      <div className="flex justify-end gap-2.5 border-t border-border pt-4">
        <Button variant="outline" onClick={onClose}>
          Cancel
        </Button>
        <Button type="submit" variant="primary">
          {initialActivity ? "Save Changes" : "Add Activity"}
        </Button>
      </div>
    </form>
  );
}

export function ActivityModal({
  open,
  onClose,
  initialActivity,
  currency,
  onSave,
}: ActivityModalProps) {
  return (
    <Modal
      open={open}
      onClose={onClose}
      title={initialActivity ? "Edit Activity" : "Add Activity"}
      description="Update schedule timing, cost ledger, and transit connection to the next stop."
      maxWidthClass="max-w-xl"
    >
      {open && (
        <ActivityForm
          key={initialActivity?.id ?? "new-activity"}
          initialActivity={initialActivity}
          currency={currency}
          onClose={onClose}
          onSave={onSave}
        />
      )}
    </Modal>
  );
}
