"use client";

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  useSyncExternalStore,
} from "react";
import { CheckCircle2, Info, AlertCircle, X } from "lucide-react";
import {
  DEFAULT_USER_PROFILE,
  DEFAULT_USER_SETTINGS,
  SAMPLE_TRIPS,
} from "@/data/sample-data";
import {
  healthService,
  setStoredAccessToken,
  tripService,
} from "@/lib/api";
import type { Trip, UserProfile, UserSettings } from "@/types/travel";

const TRIPS_STORAGE_KEY = "roamwise_trips_v2";
const PROFILE_STORAGE_KEY = "roamwise_profile_v2";
const SETTINGS_STORAGE_KEY = "roamwise_settings_v2";
const AUTH_SESSION_KEY = "roamwise_authenticated_v1";

export type BackendStatus = "checking" | "connected" | "offline";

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

  isHydrated: boolean;
  trips: Trip[];
  isLoadingTrips: boolean;
  tripsError: string | null;
  refreshTrips: () => Promise<void>;
  getTripById: (id: string) => Trip | undefined;
  addTrip: (trip: Trip) => void;
  updateTrip: (tripId: string, updater: (prev: Trip) => Trip) => void;
  deleteTrip: (tripId: string) => void;
  duplicateTrip: (tripId: string) => Trip | null;
  resetSampleData: () => void;

  isAuthenticated: boolean;
  user: UserProfile;
  settings: UserSettings;
  completeAuthSession: (profilePatch?: Partial<UserProfile>, token?: string) => void;
  signOut: () => void;
  updateProfile: (patch: Partial<UserProfile>) => void;
  updateSettings: (patch: Partial<UserSettings>) => void;

  pushToast: (toast: Omit<ToastItem, "id">) => void;
}

const RoamWiseContext = createContext<RoamWiseContextValue | null>(null);

function safeReadJson<T>(key: string, fallback: T): T {
  if (typeof window === "undefined") return fallback;
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function safeWriteJson<T>(key: string, value: T): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Ignore storage quota errors
  }
}

const emptySubscribe = () => () => {};

export function RoamWiseProvider({ children }: { children: React.ReactNode }) {
  const isHydrated = useSyncExternalStore(
    emptySubscribe,
    () => true,
    () => false
  );

  const [backendStatus, setBackendStatus] = useState<BackendStatus>("checking");
  const [backendMessage, setBackendMessage] = useState("Connecting to FastAPI...");

  const [trips, setTrips] = useState<Trip[]>([]);
  const [isLoadingTrips, setIsLoadingTrips] = useState(true);
  const [tripsError, setTripsError] = useState<string | null>(null);

  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [user, setUser] = useState<UserProfile>(DEFAULT_USER_PROFILE);
  const [settings, setSettings] = useState<UserSettings>(DEFAULT_USER_SETTINGS);

  const [toasts, setToasts] = useState<ToastItem[]>([]);

  const pushToast = useCallback((toast: Omit<ToastItem, "id">) => {
    const id = `toast-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
    setToasts((prev) => [...prev, { ...toast, id }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((item) => item.id !== id));
    }, 4500);
  }, []);

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((item) => item.id !== id));
  }, []);

  const recheckBackend = useCallback(async () => {
    setBackendStatus("checking");
    try {
      const res = await healthService.check();
      setBackendStatus("connected");
      setBackendMessage(res.message || "FastAPI Connected");
    } catch {
      setBackendStatus("offline");
      setBackendMessage("FastAPI offline · Using local workspace");
    }
  }, []);

  const refreshTrips = useCallback(async () => {
    setIsLoadingTrips(true);
    setTripsError(null);
    try {
      const remoteTrips = await tripService.listTrips();
      if (Array.isArray(remoteTrips)) {
        setTrips(remoteTrips);
        safeWriteJson(TRIPS_STORAGE_KEY, remoteTrips);
        setIsLoadingTrips(false);
        return;
      }
    } catch {
      // Backend /api/trips is optional until implemented; fall back to persisted local sample data
    }

    const stored = safeReadJson<Trip[] | null>(TRIPS_STORAGE_KEY, null);
    if (stored !== null) {
      setTrips(stored);
    } else {
      setTrips(SAMPLE_TRIPS);
      safeWriteJson(TRIPS_STORAGE_KEY, SAMPLE_TRIPS);
    }
    setIsLoadingTrips(false);
  }, []);

  useEffect(() => {
    let active = true;
    const hydrateWorkspace = async () => {
      await Promise.resolve();
      if (!active) return;

      const storedProfile = safeReadJson<UserProfile>(
        PROFILE_STORAGE_KEY,
        DEFAULT_USER_PROFILE
      );
      const storedSettings = safeReadJson<UserSettings>(
        SETTINGS_STORAGE_KEY,
        DEFAULT_USER_SETTINGS
      );
      const storedAuth = safeReadJson<boolean>(AUTH_SESSION_KEY, true);

      setUser(storedProfile);
      setSettings(storedSettings);
      setIsAuthenticated(storedAuth);

      await Promise.all([recheckBackend(), refreshTrips()]);
    };

    void hydrateWorkspace();
    return () => {
      active = false;
    };
  }, [recheckBackend, refreshTrips]);

  const getTripById = useCallback(
    (id: string) => trips.find((t) => t.id === id),
    [trips]
  );

  const addTrip = useCallback((trip: Trip) => {
    setTrips((prev) => {
      const next = [trip, ...prev];
      safeWriteJson(TRIPS_STORAGE_KEY, next);
      return next;
    });
  }, []);

  const updateTrip = useCallback(
    (tripId: string, updater: (prev: Trip) => Trip) => {
      setTrips((prev) => {
        const next = prev.map((t) =>
          t.id === tripId
            ? { ...updater(t), updatedAt: new Date().toISOString() }
            : t
        );
        safeWriteJson(TRIPS_STORAGE_KEY, next);
        return next;
      });
    },
    []
  );

  const deleteTrip = useCallback((tripId: string) => {
    setTrips((prev) => {
      const next = prev.filter((t) => t.id !== tripId);
      safeWriteJson(TRIPS_STORAGE_KEY, next);
      return next;
    });
  }, []);

  const duplicateTrip = useCallback(
    (tripId: string) => {
      const existing = trips.find((t) => t.id === tripId);
      if (!existing) return null;
      const copy: Trip = {
        ...existing,
        id: `trip-${Date.now()}`,
        title: `${existing.title} (Copy)`,
        status: "planning",
        updatedAt: new Date().toISOString(),
        days: existing.days.map((day) => ({
          ...day,
          activities: day.activities.map((act) => ({
            ...act,
            id: `${act.id}-copy-${Math.random().toString(36).slice(2, 6)}`,
          })),
        })),
      };
      addTrip(copy);
      return copy;
    },
    [trips, addTrip]
  );

  const resetSampleData = useCallback(() => {
    setTrips(SAMPLE_TRIPS);
    safeWriteJson(TRIPS_STORAGE_KEY, SAMPLE_TRIPS);
    setUser(DEFAULT_USER_PROFILE);
    safeWriteJson(PROFILE_STORAGE_KEY, DEFAULT_USER_PROFILE);
    setSettings(DEFAULT_USER_SETTINGS);
    safeWriteJson(SETTINGS_STORAGE_KEY, DEFAULT_USER_SETTINGS);
    pushToast({
      variant: "info",
      title: "Sample workspace restored",
      description: "4 curated sample itineraries and default profile restored.",
    });
  }, [pushToast]);

  const completeAuthSession = useCallback(
    (profilePatch?: Partial<UserProfile>, token?: string) => {
      if (token) {
        setStoredAccessToken(token);
      }
      setIsAuthenticated(true);
      safeWriteJson(AUTH_SESSION_KEY, true);
      if (profilePatch) {
        setUser((prev) => {
          const next = { ...prev, ...profilePatch };
          safeWriteJson(PROFILE_STORAGE_KEY, next);
          return next;
        });
      }
    },
    []
  );

  const signOut = useCallback(() => {
    setStoredAccessToken(null);
    setIsAuthenticated(false);
    safeWriteJson(AUTH_SESSION_KEY, false);
    pushToast({
      variant: "info",
      title: "Signed out",
      description: "You can sign back in anytime.",
    });
  }, [pushToast]);

  const updateProfile = useCallback((patch: Partial<UserProfile>) => {
    setUser((prev) => {
      const fullName = patch.fullName ?? prev.fullName;
      const initials = fullName
        .split(" ")
        .filter(Boolean)
        .slice(0, 2)
        .map((n) => n[0]?.toUpperCase() ?? "")
        .join("");
      const next: UserProfile = {
        ...prev,
        ...patch,
        avatarInitials: initials || prev.avatarInitials,
      };
      safeWriteJson(PROFILE_STORAGE_KEY, next);
      return next;
    });
  }, []);

  const updateSettings = useCallback((patch: Partial<UserSettings>) => {
    setSettings((prev) => {
      const next: UserSettings = {
        ...prev,
        ...patch,
        notifications: patch.notifications
          ? { ...prev.notifications, ...patch.notifications }
          : prev.notifications,
      };
      safeWriteJson(SETTINGS_STORAGE_KEY, next);
      return next;
    });
  }, []);

  const value = useMemo<RoamWiseContextValue>(
    () => ({
      backendStatus,
      backendMessage,
      recheckBackend,
      isHydrated,
      trips,
      isLoadingTrips,
      tripsError,
      refreshTrips,
      getTripById,
      addTrip,
      updateTrip,
      deleteTrip,
      duplicateTrip,
      resetSampleData,
      isAuthenticated,
      user,
      settings,
      completeAuthSession,
      signOut,
      updateProfile,
      updateSettings,
      pushToast,
    }),
    [
      backendStatus,
      backendMessage,
      recheckBackend,
      isHydrated,
      trips,
      isLoadingTrips,
      tripsError,
      refreshTrips,
      getTripById,
      addTrip,
      updateTrip,
      deleteTrip,
      duplicateTrip,
      resetSampleData,
      isAuthenticated,
      user,
      settings,
      completeAuthSession,
      signOut,
      updateProfile,
      updateSettings,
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
