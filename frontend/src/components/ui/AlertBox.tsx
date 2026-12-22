import React from "react";
import { AlertCircle } from "lucide-react";

export function AlertBox({
  title,
  children,
}: {
  title: string;
  children: React.ReactNode;
}) {
  return (
    <div
      role="alert"
      className="rounded-2xl border border-coral/30 bg-coral/8 p-4 text-xs text-foreground"
    >
      <div className="flex items-start gap-2.5">
        <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-coral" />
        <div className="space-y-1">
          <p className="font-semibold text-coral">{title}</p>
          <div className="leading-relaxed text-foreground-muted">{children}</div>
        </div>
      </div>
    </div>
  );
}
