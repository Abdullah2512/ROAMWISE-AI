import Link from "next/link";
import { Compass } from "lucide-react";
import { AppShell } from "@/components/layout/AppShell";
import { Button } from "@/components/ui/Button";

export default function NotFoundPage() {
  return (
    <AppShell>
      <div className="flex flex-col items-center justify-center py-20 text-center">
        <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-accent/10 text-accent">
          <Compass className="h-8 w-8" />
        </div>
        <p className="mt-5 font-mono text-xs uppercase tracking-[0.2em] text-foreground-muted">
          404 · Off the map
        </p>
        <h1 className="mt-2 text-3xl font-bold tracking-tight text-foreground">
          This route doesn’t exist yet.
        </h1>
        <p className="mt-2 max-w-md text-sm text-foreground-muted">
          Return to your dashboard to inspect saved itineraries, or launch the
          trip planner to chart a new destination.
        </p>
        <div className="mt-6 flex flex-wrap gap-3">
          <Link href="/dashboard">
            <Button variant="primary">Go to Dashboard</Button>
          </Link>
          <Link href="/">
            <Button variant="outline">Back to Home</Button>
          </Link>
        </div>
      </div>
    </AppShell>
  );
}
