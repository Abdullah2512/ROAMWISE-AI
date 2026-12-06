/**
 * Public client-side environment configuration.
 * Only NEXT_PUBLIC_* variables are read here; never store or read secrets in frontend code.
 */
export const env = {
  apiBaseUrl:
    process.env.NEXT_PUBLIC_API_URL?.replace(/\/+$/, "") ||
    "http://127.0.0.1:8000",
} as const;
