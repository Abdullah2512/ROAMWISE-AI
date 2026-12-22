"use client";

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from "react";
import { AlertCircle, CheckCircle2, Info, X } from "lucide-react";
import { ApiError, getAccessToken, onSessionChange } from "@/lib/api";
import { authService, healthService } from "@/lib/services";
import type { User } from "@/types/api";

export type BackendStatus = "checking" | "connected" | "offline";
export type SessionStatus = "loading" | "authenticated" | "anonymous";

export interface ToastItem {
  id: string;
  variant: "success" | "info" | "error";
  title: string;
  description?: string;
}

interface RoamWiseContextValue {
  backendStatus: BackendStatus;
  backendMessage: string;
  recheckBackend: () => Promise<void>;
  sessionStatus: SessionStatus;
  isAuthenticated: boolean;
  user: User | null;
  signIn: (email: string, password: string) => Promise<User>;
  signOut: () => Promise<void>;
  refreshUser: () => Promise<void>;
  pushToast: (toast: Omit<ToastItem, "id">) => void;
}

const RoamWiseContext = createContext<RoamWiseContextValue | null>(null);

export function RoamWiseProvider({ children }: { children: React.ReactNode }) {
  const [backendStatus, setBackendStatus] = useState<BackendStatus>("checking");
  const [backendMessage, setBackendMessage] = useState("Connecting to API…");
  const [sessionStatus, setSessionStatus] = useState<SessionStatus>("loading");
  const [user, setUser] = useState<User | null>(null);
  const [toasts, setToasts] = useState<ToastItem[]>([]);

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const pushToast = useCallback(
    (toast: Omit<ToastItem, "id">) => {
      const id = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
      setToasts((prev) => [...prev.slice(-3), { ...toast, id }]);
      setTimeout(() => dismissToast(id), 4500);
    },
    [dismissToast]
  );

  const recheckBackend = useCallback(async () => {
    setBackendStatus("checking");
    setBackendMessage("Connecting to API…");
    try {
      await healthService.check();
      setBackendStatus("connected");
      setBackendMessage("API connected");
    } catch {
      setBackendStatus("offline");
      setBackendMessage("API unreachable");
    }
  }, []);

  const refreshUser = useCallback(async () => {
    if (!getAccessToken()) {
      setUser(null);
      setSessionStatus("anonymous");
      return;
    }
    try {
      const me = await authService.me();
      setUser(me);
      setSessionStatus("authenticated");
    } catch (error) {
      // A network failure keeps the stored session; auth failures end it.
      if (error instanceof ApiError && error.isNetworkError) {
        setSessionStatus((prev) => (prev === "loading" ? "anonymous" : prev));
        return;
      }
      setUser(null);
      setSessionStatus("anonymous");
    }
  }, []);

  useEffect(() => {
    // Initial load: check the API and restore any stored session.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void recheckBackend();
    void refreshUser();
  }, [recheckBackend, refreshUser]);

  useEffect(
    () =>
      onSessionChange(() => {
        if (!getAccessToken()) {
          setUser(null);
          setSessionStatus("anonymous");
        }
      }),
    []
  );

  const signIn = useCallback(async (email: string, password: string) => {
    const me = await authService.login({ email, password });
    setUser(me);
    setSessionStatus("authenticated");
    return me;
  }, []);

  const signOut = useCallback(async () => {
    try {
      await authService.logout();
    } catch {
      // Tokens are cleared locally even if the server could not be reached.
    }
    setUser(null);
    setSessionStatus("anonymous");
  }, []);

  const value = useMemo<RoamWiseContextValue>(
    () => ({
      backendStatus,
      backendMessage,
      recheckBackend,
      sessionStatus,
      isAuthenticated: sessionStatus === "authenticated" && user !== null,
      user,
      signIn,
      signOut,
      refreshUser,
      pushToast,
    }),
    [
      backendStatus,
      backendMessage,
      recheckBackend,
      sessionStatus,
      user,
      signIn,
      signOut,
      refreshUser,
      pushToast,
    ]
  );

  return (
    <RoamWiseContext.Provider value={value}>
      {children}

      {/* Floating Toast Stack */}
      {toasts.length > 0 && (
        <div
          aria-live="polite"
          className="no-print fixed bottom-5 right-5 z-50 flex w-full max-w-sm flex-col gap-2.5 px-4 sm:px-0"
        >
          {toasts.map((t) => (
            <div
              key={t.id}
              className="animate-fade-in-up flex items-start gap-3 rounded-2xl border border-border bg-surface/95 p-4 shadow-xl backdrop-blur-md"
            >
              {t.variant === "success" && (
                <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-accent" />
              )}
              {t.variant === "info" && (
                <Info className="mt-0.5 h-5 w-5 shrink-0 text-amber" />
              )}
              {t.variant === "error" && (
                <AlertCircle className="mt-0.5 h-5 w-5 shrink-0 text-coral" />
              )}
              <div className="min-w-0 flex-1">
                <p className="text-sm font-semibold text-foreground">{t.title}</p>
                {t.description && (
                  <p className="mt-0.5 text-xs leading-relaxed text-foreground-muted">
                    {t.description}
                  </p>
                )}
              </div>
              <button
                type="button"
                onClick={() => dismissToast(t.id)}
                className="rounded-lg p-1 text-foreground-muted transition hover:bg-surface-muted hover:text-foreground"
                aria-label="Dismiss notification"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          ))}
        </div>
      )}
    </RoamWiseContext.Provider>
  );
}

export function useRoamWise() {
  const ctx = useContext(RoamWiseContext);
  if (!ctx) {
    throw new Error("useRoamWise must be used within RoamWiseProvider");
  }
  return ctx;
}
