import { env } from "@/lib/env";
import type { TokenPair } from "@/types/api";

/**
 * HTTP client for the RoamWise FastAPI backend.
 *
 * - Sends the access token as a Bearer header.
 * - On a 401 it refreshes the token pair once (POST /api/auth/refresh,
 *   which rotates the refresh token) and retries the request; if the
 *   refresh fails the session is cleared.
 * - Turns FastAPI error bodies (string or validation-error arrays) into a
 *   readable message.
 */

const ACCESS_KEY = "roamwise_access_token";
const REFRESH_KEY = "roamwise_refresh_token";
const DEFAULT_TIMEOUT_MS = 20_000;

export class ApiError extends Error {
  status: number;
  detail: unknown;
  isNetworkError: boolean;

  constructor(
    message: string,
    status: number,
    detail?: unknown,
    isNetworkError = false
  ) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.detail = detail;
    this.isNetworkError = isNetworkError;
  }
}

// --- Token storage --------------------------------------------------------

type SessionListener = () => void;
const sessionListeners = new Set<SessionListener>();

export function onSessionChange(listener: SessionListener): () => void {
  sessionListeners.add(listener);
  return () => sessionListeners.delete(listener);
}

function notifySessionChange() {
  sessionListeners.forEach((listener) => listener());
}

function readStorage(key: string): string | null {
  if (typeof window === "undefined") return null;
  try {
    return window.localStorage.getItem(key);
  } catch {
    return null;
  }
}

export function getAccessToken(): string | null {
  return readStorage(ACCESS_KEY);
}

export function getRefreshToken(): string | null {
  return readStorage(REFRESH_KEY);
}

export function storeTokens(tokens: TokenPair): void {
  if (typeof window === "undefined") return;
  window.localStorage.setItem(ACCESS_KEY, tokens.access_token);
  window.localStorage.setItem(REFRESH_KEY, tokens.refresh_token);
  notifySessionChange();
}

export function clearTokens(): void {
  if (typeof window === "undefined") return;
  window.localStorage.removeItem(ACCESS_KEY);
  window.localStorage.removeItem(REFRESH_KEY);
  notifySessionChange();
}

// --- Error formatting -----------------------------------------------------

interface ValidationIssue {
  loc?: (string | number)[];
  msg?: string;
}

function humanizeField(loc: (string | number)[] | undefined): string {
  if (!loc) return "";
  const parts = loc.filter((p) => p !== "body" && p !== "query" && p !== "path");
  const name = parts.length ? String(parts[parts.length - 1]) : "";
  return name.replace(/_/g, " ");
}

export function errorMessage(detail: unknown, fallback: string): string {
  if (typeof detail === "string" && detail.trim()) return detail;
  if (Array.isArray(detail) && detail.length > 0) {
    return detail
      .slice(0, 3)
      .map((issue: ValidationIssue) => {
        const field = humanizeField(issue.loc);
        const msg = (issue.msg ?? "Invalid value").replace(/^Value error, /, "");
        return field ? `${field}: ${msg}` : msg;
      })
      .join(" · ");
  }
  return fallback;
}

function statusFallback(status: number): string {
  if (status === 401) return "Your session has expired. Please sign in again.";
  if (status === 403) return "You do not have permission to do that.";
  if (status === 404) return "Not found.";
  if (status === 409) return "That conflicts with the current state. Refresh and try again.";
  if (status === 413) return "The file is too large.";
  if (status === 422) return "Some fields are invalid.";
  if (status >= 500) return "The server could not complete the request.";
  return `Request failed (${status}).`;
}

// --- Requests ---------------------------------------------------------------

export interface RequestOptions {
  method?: "GET" | "POST" | "PATCH" | "PUT" | "DELETE";
  body?: unknown;
  query?: Record<string, string | number | boolean | null | undefined>;
  auth?: boolean;
  timeoutMs?: number;
  responseType?: "json" | "blob";
}

export function buildUrl(
  path: string,
  query?: RequestOptions["query"]
): string {
  const url = new URL(`${env.apiBaseUrl}/api${path}`);
  if (query) {
    for (const [key, value] of Object.entries(query)) {
      if (value === undefined || value === null || value === "") continue;
      url.searchParams.set(key, String(value));
    }
  }
  return url.toString();
}

let refreshInFlight: Promise<boolean> | null = null;

async function refreshSession(): Promise<boolean> {
  const refreshToken = getRefreshToken();
  if (!refreshToken) return false;
  if (!refreshInFlight) {
    refreshInFlight = (async () => {
      try {
        const response = await fetch(buildUrl("/auth/refresh"), {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ refresh_token: refreshToken }),
        });
        if (!response.ok) {
          clearTokens();
          return false;
        }
        storeTokens((await response.json()) as TokenPair);
        return true;
      } catch {
        return false;
      } finally {
        refreshInFlight = null;
      }
    })();
  }
  return refreshInFlight;
}

async function send(path: string, options: RequestOptions): Promise<Response> {
  const headers: Record<string, string> = { Accept: "application/json" };
  let body: BodyInit | undefined;
  if (options.body instanceof FormData) {
    body = options.body; // browser sets the multipart boundary
  } else if (options.body !== undefined) {
    headers["Content-Type"] = "application/json";
    body = JSON.stringify(options.body);
  }
  if (options.auth !== false) {
    const token = getAccessToken();
    if (token) headers.Authorization = `Bearer ${token}`;
  }

  const controller = new AbortController();
  const timer = setTimeout(
    () => controller.abort(),
    options.timeoutMs ?? DEFAULT_TIMEOUT_MS
  );
  try {
    return await fetch(buildUrl(path, options.query), {
      method: options.method ?? "GET",
      headers,
      body,
      signal: controller.signal,
    });
  } catch (error) {
    const aborted = error instanceof DOMException && error.name === "AbortError";
    throw new ApiError(
      aborted
        ? "The request timed out. Please try again."
        : "Cannot reach the RoamWise API. Check your connection or that the backend is running.",
      0,
      undefined,
      true
    );
  } finally {
    clearTimeout(timer);
  }
}

export async function apiRequest<T>(
  path: string,
  options: RequestOptions = {}
): Promise<T> {
  let response = await send(path, options);

  if (
    response.status === 401 &&
    options.auth !== false &&
    getRefreshToken() &&
    (await refreshSession())
  ) {
    response = await send(path, options);
  }

  if (!response.ok) {
    let detail: unknown;
    try {
      const data = await response.json();
      detail = data?.detail ?? data?.message;
    } catch {
      detail = undefined;
    }
    if (response.status === 401 && options.auth !== false) clearTokens();
    throw new ApiError(
      errorMessage(detail, statusFallback(response.status)),
      response.status,
      detail
    );
  }

  if (response.status === 204) return undefined as T;
  if (options.responseType === "blob") return (await response.blob()) as T;
  return (await response.json()) as T;
}

export function describeError(error: unknown, fallback = "Something went wrong."): string {
  if (error instanceof ApiError) return error.message;
  if (error instanceof Error && error.message) return error.message;
  return fallback;
}
