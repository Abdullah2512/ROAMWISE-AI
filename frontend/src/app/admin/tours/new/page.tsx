"use client";

import React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { TourForm } from "@/components/admin/TourForm";
import { PageHeader } from "@/components/ui/PageHeader";
import { useRoamWise } from "@/context/RoamWiseProvider";
import { adminService } from "@/lib/services";

export default function NewTourPage() {
  const router = useRouter();
  const { pushToast } = useRoamWise();
  return (
    <div className="space-y-6">
      <Link href="/admin/tours" className="inline-flex items-center gap-2 text-xs font-semibold text-foreground-muted hover:text-foreground">
        <ArrowLeft className="h-4 w-4" /> All tours
      </Link>
      <PageHeader eyebrow="Admin" title="New tour" description="After saving, add departure dates so customers can book." />
      <TourForm
        submitLabel="Create tour"
        onSubmit={async (payload) => {
          const tour = await adminService.createTour(payload);
          pushToast({ variant: "success", title: "Tour created", description: "Now add departures." });
          router.push(`/admin/tours/${tour.id}`);
        }}
      />
    </div>
  );
}
