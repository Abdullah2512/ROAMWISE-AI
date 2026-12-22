/**
 * Public client-side environment configuration.
 * Only NEXT_PUBLIC_* variables are read here; never store or read secrets in frontend code.
 */
export const env = {
  apiBaseUrl:
    process.env.NEXT_PUBLIC_API_URL?.replace(/\/+$/, "") ||
    "http://127.0.0.1:8000",
  /** Shown to customers paying by bank transfer (account title, bank, IBAN). */
  bankTransferInstructions:
    process.env.NEXT_PUBLIC_BANK_TRANSFER_INSTRUCTIONS?.trim() || "",
  /** Where customers can pay in cash (office address / hours). */
  cashPaymentInstructions:
    process.env.NEXT_PUBLIC_CASH_PAYMENT_INSTRUCTIONS?.trim() || "",
} as const;
