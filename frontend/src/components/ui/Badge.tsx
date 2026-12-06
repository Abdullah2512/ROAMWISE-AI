import React from "react";

type BadgeTone = "neutral" | "accent" | "amber" | "coral" | "emerald" | "slate";

interface BadgeProps {
  tone?: BadgeTone;
  className?: string;
  children: React.ReactNode;
}

const TONE_CLASSES: Record<BadgeTone, string> = {
  neutral: "bg-surface-muted text-foreground-muted border-border",
  accent: "bg-accent/10 text-accent border-accent/20",
  amber: "bg-amber/12 text-amber border-amber/25",
  coral: "bg-coral/10 text-coral border-coral/25",
  emerald: "bg-emerald-500/10 text-emerald-700 border-emerald-500/20",
  slate: "bg-foreground/8 text-foreground border-foreground/15",
};

export function Badge({
  tone = "neutral",
  className = "",
  children,
}: BadgeProps) {
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-medium tracking-tight ${TONE_CLASSES[tone]} ${className}`}
    >
      {children}
    </span>
  );
}
