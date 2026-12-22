/**
 * One function per backend endpoint (see backend/README.md for the list).
 * Paths are relative to `${NEXT_PUBLIC_API_URL}/api`.
 */
import { apiRequest, clearTokens, getRefreshToken, storeTokens } from "@/lib/api";
import type {
  AdminBooking,
  AdminCustomer,
  AdminPayment,
  AdminStatistics,
  AdminSummary,
  Booking,
  BookingStatus,
  CustomerProfile,
  DashboardBooking,
  Departure,
  DestinationDetail,
  DestinationSummary,
  ItineraryModification,
  Page,
  Payment,
  PaymentMethod,
  PaymentReceipt,
  PaymentStatus,
  ProofUpload,
  SafepayCheckout,
  SafepayVerification,
  TokenPair,
  Tour,
  TourFilters,
  TourInput,
  TravelItinerary,
  TravelPlanRequest,
  User,
} from "@/types/api";

type Paging = { page?: number; page_size?: number };

// --- Health ----------------------------------------------------------------
export const healthService = {
  check: () =>
    apiRequest<{ status: string; message: string }>("/health", {
      auth: false,
      timeoutMs: 5000,
    }),
};

// --- Auth ------------------------------------------------------------------
export const authService = {
  register: (payload: { full_name: string; email: string; password: string }) =>
    apiRequest<User>("/auth/register", { method: "POST", body: payload, auth: false }),

  async login(payload: { email: string; password: string }): Promise<User> {
    const tokens = await apiRequest<TokenPair>("/auth/login", {
      method: "POST",
      body: payload,
      auth: false,
    });
    storeTokens(tokens);
    return authService.me();
  },

  me: () => apiRequest<User>("/auth/me"),

  async logout(): Promise<void> {
    const refreshToken = getRefreshToken();
    try {
      if (refreshToken) {
        await apiRequest<void>("/auth/logout", {
          method: "POST",
          body: { refresh_token: refreshToken },
          auth: false,
        });
      }
    } finally {
      clearTokens();
    }
  },
};

// --- Tours & destinations ----------------------------------------------------
export const tourService = {
  list: (filters: TourFilters = {}) =>
    apiRequest<Page<Tour>>("/tours", { query: { ...filters }, auth: false }),
  get: (id: number) => apiRequest<Tour>(`/tours/${id}`, { auth: false }),
  departures: (tourId: number, paging: Paging = {}) =>
    apiRequest<Page<Departure>>(`/tours/${tourId}/departures`, {
      query: { page_size: 100, ...paging },
      auth: false,
    }),
  destinations: (paging: Paging = {}) =>
    apiRequest<Page<DestinationSummary>>("/destinations", {
      query: { page_size: 100, ...paging },
      auth: false,
    }),
  destination: (name: string, paging: Paging = {}) =>
    apiRequest<DestinationDetail>(`/destinations/${encodeURIComponent(name)}`, {
      query: { ...paging },
      auth: false,
    }),
};

// --- Bookings (customer) -------------------------------------------------------
export const bookingService = {
  create: (payload: { tour_id: number; departure_date: string; travelers: number }) =>
    apiRequest<Booking>("/bookings", { method: "POST", body: payload }),
  get: (id: number) => apiRequest<Booking>(`/bookings/${id}`),
  cancel: (id: number) =>
    apiRequest<Booking>(`/bookings/${id}/cancel`, { method: "POST" }),
};

// --- Payments (customer) -------------------------------------------------------
export const paymentService = {
  safepayCheckout: (bookingId: number) =>
    apiRequest<SafepayCheckout>(`/bookings/${bookingId}/payments/safepay-checkout`, {
      method: "POST",
      timeoutMs: 45_000,
    }),
  uploadProof: (bookingId: number, file: File) => {
    const form = new FormData();
    form.append("file", file);
    return apiRequest<ProofUpload>(
      `/bookings/${bookingId}/payments/bank-transfer/proof`,
      { method: "POST", body: form, timeoutMs: 60_000 }
    );
  },
  bankTransfer: (
    bookingId: number,
    payload: { transaction_reference: string; proof_key?: string; proof_url?: string }
  ) =>
    apiRequest<Payment>(`/bookings/${bookingId}/payments/bank-transfer`, {
      method: "POST",
      body: payload,
    }),
  cash: (bookingId: number) =>
    apiRequest<Payment>(`/bookings/${bookingId}/payments/cash`, { method: "POST" }),
  mine: (filters: Paging & { status?: PaymentStatus; payment_method?: PaymentMethod } = {}) =>
    apiRequest<Page<Payment>>("/payments/me", { query: { ...filters } }),
  get: (id: number) => apiRequest<Payment>(`/payments/${id}`),
  receipt: (id: number) => apiRequest<PaymentReceipt>(`/payments/${id}/receipt`),
  proof: (id: number) =>
    apiRequest<Blob>(`/payments/${id}/proof`, { responseType: "blob" }),
  verifySafepay: (id: number) =>
    apiRequest<SafepayVerification>(`/payments/${id}/safepay/verify`, {
      method: "POST",
      timeoutMs: 45_000,
    }),
};

// --- Customer dashboard ------------------------------------------------------------
export const customerService = {
  profile: () => apiRequest<CustomerProfile>("/customers/me"),
  updateProfile: (payload: { full_name?: string; email?: string }) =>
    apiRequest<CustomerProfile>("/customers/me", { method: "PATCH", body: payload }),
  changePassword: (payload: { current_password: string; new_password: string }) =>
    apiRequest<void>("/customers/me/change-password", { method: "POST", body: payload }),
  bookings: (filters: Paging & { status?: BookingStatus } = {}) =>
    apiRequest<Page<DashboardBooking>>("/customers/me/bookings", {
      query: { ...filters },
    }),
  booking: (id: number) => apiRequest<DashboardBooking>(`/customers/me/bookings/${id}`),
};

// --- AI travel planner ----------------------------------------------------------------
const PLANNER_TIMEOUT_MS = 120_000;
export const plannerService = {
  create: (payload: TravelPlanRequest) =>
    apiRequest<TravelItinerary>("/travel-planner/itineraries", {
      method: "POST",
      body: payload,
      timeoutMs: PLANNER_TIMEOUT_MS,
    }),
  list: (paging: Paging = {}) =>
    apiRequest<Page<TravelItinerary>>("/travel-planner/itineraries", {
      query: { ...paging },
    }),
  get: (id: number) => apiRequest<TravelItinerary>(`/travel-planner/itineraries/${id}`),
  modify: (id: number, payload: ItineraryModification) =>
    apiRequest<TravelItinerary>(`/travel-planner/itineraries/${id}`, {
      method: "PATCH",
      body: payload,
      timeoutMs: PLANNER_TIMEOUT_MS,
    }),
  regenerate: (id: number, instructions?: string) =>
    apiRequest<TravelItinerary>(`/travel-planner/itineraries/${id}/regenerate`, {
      method: "POST",
      body: instructions ? { instructions } : {},
      timeoutMs: PLANNER_TIMEOUT_MS,
    }),
};

// --- Admin -------------------------------------------------------------------------------
export const adminService = {
  summary: () => apiRequest<AdminSummary>("/admin/dashboard/summary"),
  statistics: (range: { start_date?: string; end_date?: string } = {}) =>
    apiRequest<AdminStatistics>("/admin/dashboard/statistics", { query: range }),

  tours: (filters: TourFilters = {}) =>
    apiRequest<Page<Tour>>("/admin/tours", { query: { ...filters } }),
  tour: (id: number) => apiRequest<Tour>(`/admin/tours/${id}`),
  createTour: (payload: TourInput) =>
    apiRequest<Tour>("/tours", { method: "POST", body: payload }),
  updateTour: (id: number, payload: Partial<TourInput>) =>
    apiRequest<Tour>(`/tours/${id}`, { method: "PATCH", body: payload }),
  deleteTour: (id: number) => apiRequest<void>(`/tours/${id}`, { method: "DELETE" }),

  departures: (filters: Paging & { tour_id?: number } = {}) =>
    apiRequest<Page<Departure>>("/admin/departures", {
      query: { page_size: 100, ...filters },
    }),
  createDeparture: (
    tourId: number,
    payload: { departure_date: string; seat_capacity: number; is_available: boolean }
  ) =>
    apiRequest<Departure>(`/tours/${tourId}/departures`, { method: "POST", body: payload }),
  updateDeparture: (
    id: number,
    payload: { departure_date?: string; seat_capacity?: number; is_available?: boolean }
  ) =>
    apiRequest<Departure>(`/admin/departures/${id}`, { method: "PATCH", body: payload }),
  deleteDeparture: (id: number) =>
    apiRequest<void>(`/admin/departures/${id}`, { method: "DELETE" }),

  bookings: (filters: Paging & { status?: BookingStatus; user_id?: number } = {}) =>
    apiRequest<Page<AdminBooking>>("/admin/bookings", { query: { ...filters } }),
  booking: (id: number) => apiRequest<AdminBooking>(`/admin/bookings/${id}`),
  confirmBooking: (id: number) =>
    apiRequest<AdminBooking>(`/admin/bookings/${id}/confirm`, { method: "POST" }),
  cancelBooking: (id: number) =>
    apiRequest<AdminBooking>(`/admin/bookings/${id}/cancel`, { method: "POST" }),
  completeBooking: (id: number) =>
    apiRequest<AdminBooking>(`/admin/bookings/${id}/complete`, { method: "POST" }),

  payments: (
    filters: Paging & {
      status?: PaymentStatus;
      payment_method?: PaymentMethod;
      booking_id?: number;
    } = {}
  ) => apiRequest<Page<AdminPayment>>("/admin/payments", { query: { ...filters } }),
  payment: (id: number) => apiRequest<AdminPayment>(`/admin/payments/${id}`),
  paymentProof: (id: number) =>
    apiRequest<Blob>(`/admin/payments/${id}/proof`, { responseType: "blob" }),
  verifyBankTransfer: (
    id: number,
    payload: { approved: boolean; verification_reference: string; notes?: string }
  ) =>
    apiRequest<AdminPayment>(`/admin/payments/${id}/verify-bank-transfer`, {
      method: "POST",
      body: payload,
    }),
  verifyCash: (
    id: number,
    payload: { approved: boolean; verification_reference: string; notes?: string }
  ) =>
    apiRequest<AdminPayment>(`/admin/payments/${id}/verify-cash`, {
      method: "POST",
      body: payload,
    }),
  refund: (id: number, refundReference?: string) =>
    apiRequest<AdminPayment>(`/admin/payments/${id}/refund`, {
      method: "POST",
      body: refundReference ? { refund_reference: refundReference } : {},
      timeoutMs: 45_000,
    }),

  customers: (filters: Paging & { search?: string; is_active?: boolean } = {}) =>
    apiRequest<Page<AdminCustomer>>("/admin/customers", { query: { ...filters } }),
  customer: (id: number) => apiRequest<AdminCustomer>(`/admin/customers/${id}`),
  updateCustomer: (
    id: number,
    payload: { full_name?: string; email?: string; is_active?: boolean }
  ) =>
    apiRequest<AdminCustomer>(`/admin/customers/${id}`, { method: "PATCH", body: payload }),
};
