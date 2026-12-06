"use client";

import React from "react";
import { AlertTriangle, Compass, RefreshCw, Server } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { useRoamWise } from "@/context/RoamWiseProvider";
import { env } from "@/lib/env";

interface EmptyStateProps {
  icon?: React.ReactNode;
  title: string;
  description: string;
  actionLabel?: string;
  onAction?: () => void;
  secondaryAction?: React.ReactNode;
}

export function EmptyState({
  icon,
  title,
  description,
  actionLabel,
  onAction,
  secondaryAction,
}: EmptyStateProps) {
  return (
    <div className="flex flex-col items-center justify-center rounded-3xl border border-dashed border-border bg-surface/70 px-6 py-14 text-center">
      <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-surface-muted text-accent">
        {icon ?? <Compass className="h-7 w-7" />}
      </div>
      <h3 className="mt-4 text-lg font-semibold text-foreground">{title}</h3>
      <p className="mt-1.5 max-w-md text-sm leading-relaxed text-foreground-muted">
        {description}
      </p>
      {(actionLabel || secondaryAction) && (
        <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
          {actionLabel && onAction && (
            <Button variant="primary" onClick={onAction}>
              {actionLabel}
            </Button>
          )}
          {secondaryAction}
        </div>
      )}
    </div>
  );
}

interface ErrorStateProps {
  title?: string;
  message: string;
  onRetry?: () => void;
  action?: React.ReactNode;
}

export function ErrorState({
  title = "Something went wrong",
  message,
  onRetry,
  action,
}: ErrorStateProps) {
  return (
    <div className="flex flex-col items-center justify-center rounded-3xl border border-coral/25 bg-coral/5 px-6 py-12 text-center">
      <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-coral/15 text-coral">
        <AlertTriangle className="h-6 w-6" />
      </div>
      <h3 className="mt-4 text-base font-semibold text-foreground">{title}</h3>
      <p className="mt-1.5 max-w-md text-sm text-foreground-muted">{message}</p>
      <div className="mt-5 flex flex-wrap items-center justify-center gap-3">
        {onRetry && (
          <Button
            variant="outline"
            size="sm"
            onClick={onRetry}
            leftIcon={<RefreshCw className="h-3.5 w-3.5" />}
          >
            Try Again
          </Button>
        )}
        {action}
      </div>
    </div>
  );
}

export function BackendStatusBanner({ compact = false }: { compact?: boolean }) {
  const { backendStatus, backendMessage, recheckBackend } = useRoamWise();

  const dotColor =
    backendStatus === "connected"
      ? "bg-emerald-500"
      : backendStatus === "checking"
        ? "bg-amber animate-pulse"
        : "bg-coral";

  return (
    <div
      className={`flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-border bg-surface/90 px-4 ${
        compact ? "py-2" : "py-3"
      }`}
    >
      <div className="flex items-center gap-2.5 text-xs">
        <span className={`h-2.5 w-2.5 rounded-full ${dotColor}`} />
        <Server className="h-3.5 w-3.5 text-foreground-muted" />
        <span className="font-medium text-foreground">{backendMessage}</span>
        <span className="hidden font-mono text-[11px] text-foreground-muted sm:inline">
          ({env.apiBaseUrl})
        </span>
      </div>
      <button
        type="button"
        onClick={() => void recheckBackend()}
        className="inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1 text-xs font-medium text-foreground-muted transition hover:bg-surface-muted hover:text-foreground cursor-pointer"
      >
        <RefreshCw
          className={`h-3 w-3 ${backendStatus === "checking" ? "animate-spin" : ""}`}
        />
        Ping API
      </button>
    </div>
  );
}
