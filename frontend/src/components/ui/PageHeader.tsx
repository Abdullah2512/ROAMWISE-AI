import React from "react";
import { Badge } from "@/components/ui/Badge";

export function PageHeader({
  eyebrow,
  title,
  accent,
  description,
  actions,
}: {
  eyebrow?: string;
  title: string;
  accent?: string;
  description?: string;
  actions?: React.ReactNode;
}) {
  return (
    <div className="flex flex-col justify-between gap-4 border-b border-border pb-6 sm:flex-row sm:items-end">
      <div className="space-y-1.5">
        {eyebrow && <Badge tone="amber">{eyebrow}</Badge>}
        <h1 className="text-2xl font-bold tracking-tight text-foreground sm:text-3xl">
          {title}{" "}
          {accent && (
            <span className="font-serif font-normal italic text-accent">{accent}</span>
          )}
        </h1>
        {description && (
          <p className="max-w-2xl text-sm text-foreground-muted">{description}</p>
        )}
      </div>
      {actions && <div className="flex flex-wrap gap-2.5">{actions}</div>}
    </div>
  );
}
