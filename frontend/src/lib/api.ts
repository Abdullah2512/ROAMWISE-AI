import { env } from "@/lib/env";
import type {
  ApiHealthResponse,
  AuthCredentials,
  AuthResponse,
  ReplanRequest,
  SignUpPayload,
  Trip,
  TripPlanRequest,
  UserProfile,
  UserSettings,
} from "@/types/travel";

const TOKEN_STORAGE_KEY = "roamwise_access_token";

export class ApiError extends Error {
  status: number;
  detail: string;
  isNetworkError: boolean;
  isNotImplemented: boolean;

  constructor(
    message: string,
    options: {
      status?: number;
      detail?: string;
      isNetworkError?: boolean;
    } = {}
  ) {
    super(message);
    this.name = "ApiError";
    this.status = options.status ?? 0;
    this.detail = options.detail ?? message;
    this.isNetworkError = options.isNetworkError ?? false;
    this.isNotImplemented = this.status === 404 || this.status === 501;
  }
}

export function getStoredAccessToken(): string | null {
  if (typeof window === "undefined") return null;
  try {
    return window.localStorage.getItem(TOKEN_STORAGE_KEY);
  } catch {
    return null;
  }
}

export function setStoredAccessToken(token: string | null): void {
  if (typeof window === "undefined") return;
  try {
    if (token) {
      window.localStorage.setItem(TOKEN_STORAGE_KEY, token);
    } else {
      window.localStorage.removeItem(TOKEN_STORAGE_KEY);
    }
  } catch {
    // Ignore storage quota / privacy mode errors
  }
}

interface RequestOptions extends Omit<RequestInit, "body"> {
  body?: unknown;
  timeoutMs?: number;
}

export async function apiRequest<T>(
  path: string,
  options: RequestOptions = {}
): Promise<T> {
  const { body, headers, timeoutMs = 10000, ...rest } = options;
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), timeoutMs);

  const token = getStoredAccessToken();
  const normalizedPath = path.startsWith("/") ? path : `/${path}`;
  const url = `${env.apiBaseUrl}${normalizedPath}`;

  try {
    const response = await fetch(url, {
      ...rest,
      signal: controller.signal,
      headers: {
        "Content-Type": "application/json",
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
        ...headers,
      },
      body: body !== undefined ? JSON.stringify(body) : undefined,
    });

    if (!response.ok) {
      let detail = `Request failed with status ${response.status}`;
      try {
        const errorJson = (await response.json()) as {
          detail?: string;
          message?: string;
        };
        detail = errorJson.detail || errorJson.message || detail;
      } catch {
        // Non-JSON error body
      }
      throw new ApiError(detail, { status: response.status, detail });
    }

    if (response.status === 204) {
      return undefined as T;
    }

    return (await response.json()) as T;
  } catch (error) {
    if (error instanceof ApiError) {
      throw error;
    }
    if (error instanceof DOMException && error.name === "AbortError") {
      throw new ApiError("FastAPI request timed out.", {
        isNetworkError: true,
        detail: "Request timed out while waiting for the backend server.",
      });
    }
    throw new ApiError(
      "Unable to reach the FastAPI backend. Ensure it is running and CORS is configured.",
      {
        isNetworkError: true,
        detail: error instanceof Error ? error.message : "Network error",
      }
    );
  } finally {
    clearTimeout(timeoutId);
  }
}

export const healthService = {
  check: () => apiRequest<ApiHealthResponse>("/api/health", { timeoutMs: 4500 }),
};

export const authService = {
  signIn: (payload: AuthCredentials) =>
    apiRequest<AuthResponse>("/api/auth/login", {
      method: "POST",
      body: payload,
    }),
  signUp: (payload: SignUpPayload) =>
    apiRequest<AuthResponse>("/api/auth/register", {
      method: "POST",
      body: payload,
    }),
  requestPasswordReset: (email: string) =>
    apiRequest<{ message: string }>("/api/auth/forgot-password", {
      method: "POST",
      body: { email },
    }),
  me: () => apiRequest<UserProfile>("/api/auth/me"),
};

export const tripService = {
  listTrips: () => apiRequest<Trip[]>("/api/trips"),
  getTrip: (tripId: string) => apiRequest<Trip>(`/api/trips/${encodeURIComponent(tripId)}`),
  createTrip: (trip: Trip) =>
    apiRequest<Trip>("/api/trips", {
      method: "POST",
      body: trip,
    }),
  planItinerary: (payload: TripPlanRequest) =>
    apiRequest<Trip>("/api/trips/plan", {
      method: "POST",
      body: payload,
      timeoutMs: 30000,
    }),
  updateTrip: (tripId: string, trip: Partial<Trip>) =>
    apiRequest<Trip>(`/api/trips/${encodeURIComponent(tripId)}`, {
      method: "PATCH",
      body: trip,
    }),
  deleteTrip: (tripId: string) =>
    apiRequest<void>(`/api/trips/${encodeURIComponent(tripId)}`, {
      method: "DELETE",
    }),
  replanItinerary: (tripId: string, payload: ReplanRequest) =>
    apiRequest<Trip>(`/api/trips/${encodeURIComponent(tripId)}/replan`, {
      method: "POST",
      body: payload,
      timeoutMs: 30000,
    }),
};

export const profileService = {
  getProfile: () => apiRequest<{ profile: UserProfile; settings: UserSettings }>("/api/profile"),
  updateProfile: (profile: Partial<UserProfile>, settings?: Partial<UserSettings>) =>
    apiRequest<{ profile: UserProfile; settings: UserSettings }>("/api/profile", {
      method: "PATCH",
      body: { profile, settings },
    }),
  changePassword: (currentPassword: string, newPassword: string) =>
    apiRequest<{ message: string }>("/api/profile/password", {
      method: "POST",
      body: { current_password: currentPassword, new_password: newPassword },
    }),
};

export async function checkBackend() {
  return healthService.check();
}
