/**
 * Types mirroring the FastAPI response/request schemas (backend/app/schemas).
 * Field names stay snake_case to match the JSON exactly.
 * Money fields arrive as decimal strings (e.g. "74500.00").
 */

export type Money = string;
export type IsoDate = string; // YYYY-MM-DD
export type IsoDateTime = string;

export interface Page<T> {
  items: T[];
  total: number;
  page: number;
  page_size: number;
}

// --- Auth ----------------------------------------------------------------
export type UserRole = "customer" | "admin";

export interface User {
  id: number;
  full_name: string;
  email: string;
  role: UserRole;
  is_active: boolean;
  created_at: IsoDateTime;
}

export interface TokenPair {
  access_token: string;
  refresh_token: string;
  token_type: string;
  expires_in: number;
}

// --- Tours & destinations ------------------------------------------------
export interface TourItineraryDay {
  day: number;
  title: string;
  description: string;
}

export interface Tour {
  id: number;
  title: string;
  slug: string;
  description: string;
  destination: string;
  price_per_person: Money;
  duration_days: number;
  is_active: boolean;
  image_urls: string[];
  itinerary: TourItineraryDay[];
  created_at: IsoDateTime;
}

export interface TourInput {
  title: string;
  slug: string;
  description: string;
  destination: string;
  price_per_person: string;
  duration_days: number;
  is_active: boolean;
  image_urls: string[];
  itinerary: TourItineraryDay[];
}

export interface TourFilters {
  page?: number;
  page_size?: number;
  search?: string;
  destination?: string;
  min_price?: string;
  max_price?: string;
  min_duration_days?: number;
  max_duration_days?: number;
  is_active?: boolean;
}

export interface DestinationSummary {
  name: string;
  tour_count: number;
}

export interface DestinationDetail {
  name: string;
  tours: Tour[];
  total: number;
  page: number;
  page_size: number;
}

export interface Departure {
  id: number;
  tour_id: number;
  departure_date: IsoDate;
  seat_capacity: number;
  booked_seats: number;
  available_seats: number;
  is_available: boolean;
  created_at: IsoDateTime;
}

// --- Bookings ------------------------------------------------------------
export type BookingStatus = "pending" | "confirmed" | "cancelled" | "completed";

export interface Booking {
  id: number;
  booking_reference: string;
  tour_id: number;
  tour_title: string;
  departure_date: IsoDate;
  travelers: number;
  total_amount: Money;
  status: BookingStatus;
  created_at: IsoDateTime;
}

export interface AdminBooking extends Booking {
  customer_id: number;
  customer_name: string;
  customer_email: string;
}

// --- Payments ------------------------------------------------------------
export type PaymentMethod = "safepay" | "bank_transfer" | "cash";
export type PaymentStatus = "pending" | "paid" | "failed" | "refunded";

export interface Payment {
  id: number;
  booking_id: number;
  booking_reference: string;
  tour_title: string;
  amount: Money;
  currency: string;
  payment_method: PaymentMethod;
  transaction_reference: string | null;
  proof_url: string | null;
  has_uploaded_proof: boolean;
  status: PaymentStatus;
  created_at: IsoDateTime;
  verified_at: IsoDateTime | null;
  paid_at: IsoDateTime | null;
  refund_requested_at: IsoDateTime | null;
  refunded_at: IsoDateTime | null;
}

export interface AdminPayment extends Payment {
  customer_id: number;
  customer_name: string;
  customer_email: string;
  verified_by_user_id: number | null;
  verification_reference: string | null;
  verification_notes: string | null;
  refund_reference: string | null;
  refund_requested_by_user_id: number | null;
  refunded_by_user_id: number | null;
}

export interface SafepayCheckout {
  payment: Payment;
  checkout_url: string;
}

export interface SafepayVerification {
  payment: Payment;
  verified: boolean;
  provider_state: string | null;
}

export interface ProofUpload {
  proof_key: string;
  content_type: string;
  size_bytes: number;
}

export interface PaymentReceipt {
  receipt_number: string;
  payment_id: number;
  booking_reference: string;
  tour_title: string;
  amount: Money;
  currency: string;
  payment_method: PaymentMethod;
  transaction_reference: string | null;
  status: PaymentStatus;
  paid_at: IsoDateTime;
  issued_at: IsoDateTime;
}

// --- Customer dashboard --------------------------------------------------
export interface CustomerProfile {
  full_name: string;
  email: string;
  created_at: IsoDateTime;
}

export interface DashboardBooking {
  id: number;
  booking_reference: string;
  departure_date: IsoDate;
  travelers: number;
  total_amount: Money;
  status: BookingStatus;
  created_at: IsoDateTime;
  tour: {
    id: number;
    title: string;
    slug: string;
    destination: string;
    description: string;
    duration_days: number;
    image_urls: string[];
  };
  departure: {
    id: number;
    departure_date: IsoDate;
    seat_capacity: number;
    is_available: boolean;
  } | null;
  payments: {
    id: number;
    amount: Money;
    currency: string;
    payment_method: PaymentMethod;
    transaction_reference: string | null;
    status: PaymentStatus;
    created_at: IsoDateTime;
    paid_at: IsoDateTime | null;
    refund_requested_at: IsoDateTime | null;
    refunded_at: IsoDateTime | null;
  }[];
}

// --- Admin dashboard -----------------------------------------------------
export interface AdminCustomer {
  id: number;
  full_name: string;
  email: string;
  is_active: boolean;
  created_at: IsoDateTime;
}

export interface AdminSummary {
  total_customers: number;
  total_tours: number;
  total_destinations: number;
  total_bookings: number;
  net_revenue: Money;
  currency: string;
  pending_payments: number;
  recent_bookings: {
    id: number;
    booking_reference: string;
    customer_name: string;
    customer_email: string;
    tour_title: string;
    departure_date: IsoDate;
    travelers: number;
    total_amount: Money;
    status: BookingStatus;
    created_at: IsoDateTime;
  }[];
}

export interface AdminStatistics {
  start_date: IsoDate;
  end_date: IsoDate;
  total_bookings: number;
  gross_revenue: Money;
  refunds: Money;
  net_revenue: Money;
  currency: string;
  daily: {
    day: IsoDate;
    bookings: number;
    gross_revenue: Money;
    refunds: Money;
    net_revenue: Money;
  }[];
}

// --- AI travel planner ---------------------------------------------------
export interface TravelPlanRequest {
  destination?: string | null;
  budget_pkr: string;
  duration_days: number;
  travelers: number;
  interests: string[];
  start_date: IsoDate;
  preferences?: string | null;
}

export interface ItineraryActivity {
  name: string;
  location: string;
  description: string;
  estimated_cost_pkr: Money;
}

export interface GeneratedItinerary {
  title: string;
  destination: string;
  start_date: IsoDate;
  duration_days: number;
  travelers: number;
  daily_itinerary: {
    day_number: number;
    date: IsoDate;
    theme: string;
    activities: ItineraryActivity[];
  }[];
  destination_recommendations: {
    name: string;
    overview: string;
    highlights: string[];
  }[];
  estimated_budget: {
    accommodation_pkr: Money;
    transport_pkr: Money;
    food_pkr: Money;
    activities_pkr: Money;
    other_pkr: Money;
    total_pkr: Money;
  };
  travel_tips: string[];
  estimated_total_pkr: Money;
  estimated_per_traveler_pkr: Money;
}

export interface TravelItinerary {
  id: number;
  title: string;
  request: TravelPlanRequest;
  itinerary: GeneratedItinerary;
  created_at: IsoDateTime;
  updated_at: IsoDateTime;
}

export type ItineraryModification = Partial<TravelPlanRequest> & {
  instructions: string;
};
