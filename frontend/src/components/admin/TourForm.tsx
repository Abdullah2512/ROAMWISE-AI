"use client";

import React, { useState } from "react";
import { Plus, Save, Trash2 } from "lucide-react";
import { AlertBox } from "@/components/ui/AlertBox";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { Input, Textarea } from "@/components/ui/Input";
import type { Tour, TourInput, TourItineraryDay } from "@/types/api";

export function slugify(value: string): string {
  return value
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 180);
}

const SLUG_PATTERN = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

export function TourForm({
  initial,
  submitLabel,
  onSubmit,
}: {
  initial?: Tour;
  submitLabel: string;
  onSubmit: (payload: TourInput) => Promise<void>;
}) {
  const [title, setTitle] = useState(initial?.title ?? "");
  const [slug, setSlug] = useState(initial?.slug ?? "");
  const [slugTouched, setSlugTouched] = useState(Boolean(initial));
  const [destination, setDestination] = useState(initial?.destination ?? "");
  const [description, setDescription] = useState(initial?.description ?? "");
  const [price, setPrice] = useState(initial?.price_per_person ?? "");
  const [duration, setDuration] = useState(String(initial?.duration_days ?? 3));
  const [isActive, setIsActive] = useState(initial?.is_active ?? true);
  const [images, setImages] = useState((initial?.image_urls ?? []).join("\n"));
  const [days, setDays] = useState<TourItineraryDay[]>(initial?.itinerary ?? []);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [apiError, setApiError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const updateDay = (index: number, patch: Partial<TourItineraryDay>) =>
    setDays((prev) => prev.map((d, i) => (i === index ? { ...d, ...patch } : d)));

  const validate = (): TourInput | null => {
    const found: Record<string, string> = {};
    const durationNum = Number(duration);
    const priceNum = Number(price);
    const imageList = images
      .split(/\s+/)
      .map((s) => s.trim())
      .filter(Boolean);
    if (!title.trim() || title.trim().length > 150) found.title = "Enter 1–150 characters.";
    if (!SLUG_PATTERN.test(slug)) found.slug = "Lowercase letters, numbers and single hyphens only.";
    if (!destination.trim() || destination.trim().length > 100) found.destination = "Enter 1–100 characters.";
    if (!description.trim()) found.description = "Describe the tour.";
    if (!Number.isFinite(priceNum) || priceNum <= 0 || !/^\d+(\.\d{1,2})?$/.test(String(price).trim()))
      found.price = "Enter a positive amount with up to 2 decimals.";
    if (!Number.isInteger(durationNum) || durationNum < 1) found.duration = "Enter whole days (1 or more).";
    if (imageList.length > 20) found.images = "Up to 20 image URLs.";
    else if (imageList.some((u) => !/^https?:\/\/\S+$/i.test(u))) found.images = "Each image must be an http(s) URL.";
    if (days.length > durationNum) found.itinerary = "The itinerary has more days than the tour.";
    if (days.some((d) => !d.title.trim() || !d.description.trim()))
      found.itinerary = "Every itinerary day needs a title and description.";
    setErrors(found);
    if (Object.keys(found).length) return null;
    return {
      title: title.trim(),
      slug,
      destination: destination.trim(),
      description: description.trim(),
      price_per_person: priceNum.toFixed(2),
      duration_days: durationNum,
      is_active: isActive,
      image_urls: imageList,
      itinerary: days.map((d, i) => ({ day: i + 1, title: d.title.trim(), description: d.description.trim() })),
    };
  };

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setApiError(null);
    const payload = validate();
    if (!payload) return;
    setSaving(true);
    try {
      await onSubmit(payload);
    } catch (err) {
      setApiError(err instanceof Error ? err.message : "Could not save the tour.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <form onSubmit={submit} className="space-y-6" noValidate>
      {apiError && <AlertBox title="Tour not saved">{apiError}</AlertBox>}
      <Card className="space-y-4">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <Input
            id="tour-title"
            label="Title"
            value={title}
            onChange={(e) => {
              setTitle(e.target.value);
              if (!slugTouched) setSlug(slugify(e.target.value));
            }}
            error={errors.title}
          />
          <Input
            id="tour-slug"
            label="URL slug"
            value={slug}
            onChange={(e) => {
              setSlugTouched(true);
              setSlug(e.target.value);
            }}
            error={errors.slug}
          />
          <Input
            id="tour-destination"
            label="Destination"
            placeholder="e.g. Hunza Valley"
            value={destination}
            onChange={(e) => setDestination(e.target.value)}
            error={errors.destination}
          />
          <div className="grid grid-cols-2 gap-3">
            <Input
              id="tour-price"
              label="Price / person (PKR)"
              inputMode="decimal"
              value={price}
              onChange={(e) => setPrice(e.target.value)}
              error={errors.price}
            />
            <Input
              id="tour-duration"
              label="Days"
              type="number"
              min={1}
              value={duration}
              onChange={(e) => setDuration(e.target.value)}
              error={errors.duration}
            />
          </div>
        </div>
        <Textarea
          id="tour-description"
          label="Description"
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          error={errors.description}
        />
        <Textarea
          id="tour-images"
          label="Image URLs (one per line)"
          hint="Hosted photo URLs. Leave empty to use the destination's default photo."
          value={images}
          onChange={(e) => setImages(e.target.value)}
          error={errors.images}
        />
        <label className="inline-flex items-center gap-2.5 text-sm text-foreground cursor-pointer">
          <input
            type="checkbox"
            checked={isActive}
            onChange={(e) => setIsActive(e.target.checked)}
            className="h-4 w-4 rounded border-border accent-accent"
          />
          Published (visible in the marketplace)
        </label>
      </Card>

      <Card className="space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="text-base font-semibold text-foreground">Itinerary</h2>
          <Button
            variant="outline"
            size="sm"
            leftIcon={<Plus className="h-3.5 w-3.5" />}
            disabled={days.length >= Math.max(1, Number(duration) || 1)}
            onClick={() => setDays((prev) => [...prev, { day: prev.length + 1, title: "", description: "" }])}
          >
            Add day
          </Button>
        </div>
        {days.length === 0 && (
          <p className="text-sm text-foreground-muted">No itinerary days yet. Add one per tour day.</p>
        )}
        {days.map((d, i) => (
          <div key={i} className="space-y-3 rounded-2xl border border-border p-4">
            <div className="flex items-center justify-between">
              <span className="font-mono text-xs font-semibold text-accent">Day {i + 1}</span>
              <button
                type="button"
                onClick={() => setDays((prev) => prev.filter((_, idx) => idx !== i))}
                className="rounded-lg p-1.5 text-foreground-muted transition hover:bg-coral/10 hover:text-coral cursor-pointer"
                aria-label={`Remove day ${i + 1}`}
              >
                <Trash2 className="h-4 w-4" />
              </button>
            </div>
            <Input
              id={`day-${i}-title`}
              label="Title"
              value={d.title}
              onChange={(e) => updateDay(i, { title: e.target.value })}
            />
            <Textarea
              id={`day-${i}-description`}
              label="Description"
              value={d.description}
              onChange={(e) => updateDay(i, { description: e.target.value })}
            />
          </div>
        ))}
        {errors.itinerary && <p className="text-xs font-medium text-coral">{errors.itinerary}</p>}
      </Card>

      <Button type="submit" variant="secondary" size="lg" loading={saving} leftIcon={<Save className="h-4 w-4" />}>
        {submitLabel}
      </Button>
    </form>
  );
}
