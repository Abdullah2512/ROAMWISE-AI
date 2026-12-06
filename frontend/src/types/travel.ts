export type TripStatus = "upcoming" | "planning" | "completed";

export type BudgetTier = "shoestring" | "balanced" | "comfort" | "luxury";

export type TravelPace = "relaxed" | "balanced" | "fast";

export type CurrencyCode = "PKR" | "USD" | "EUR" | "GBP" | "JPY";

export type ActivityCategory =
  | "sightseeing"
  | "dining"
  | "culture"
  | "nature"
  | "stay"
  | "transit"
  | "wellness"
  | "shopping";

export type TransitMode = "walk" | "metro" | "train" | "taxi" | "ferry" | "flight";

export interface TransitLeg {
  mode: TransitMode;
  durationMinutes: number;
  distanceLabel: string;
  routeHint: string;
}

export interface ActivityItem {
  id: string;
  time: string;
  title: string;
  category: ActivityCategory;
  location: string;
  durationMinutes: number;
  cost: number;
  booked: boolean;
  notes?: string;
  transitToNext?: TransitLeg;
}

export interface ItineraryDay {
  dayNumber: number;
  date: string;
  theme: string;
  neighborhood: string;
  weatherSummary?: string;
  activities: ActivityItem[];
}

export interface Trip {
  id: string;
  title: string;
  destination: string;
  country: string;
  coverSlug: string;
  startDate: string;
  endDate: string;
  status: TripStatus;
  budgetTotal: number;
  currency: CurrencyCode;
  budgetTier: BudgetTier;
  travelersAdults: number;
  travelersChildren: number;
  pace: TravelPace;
  interests: string[];
  notes?: string;
  source: "backend" | "sample" | "draft";
  days: ItineraryDay[];
  updatedAt: string;
}

export interface TripPlanRequest {
  destination: string;
  startDate: string;
  endDate: string;
  budgetTotal: number;
  currency: CurrencyCode;
  budgetTier: BudgetTier;
  travelersAdults: number;
  travelersChildren: number;
  pace: TravelPace;
  interests: string[];
  notes?: string;
}

export interface ReplanRequest {
  dayNumber?: number;
  instruction: string;
  preserveBooked: boolean;
}

export interface PopularDestination {
  slug: string;
  name: string;
  country: string;
  region: string;
  tagline: string;
  bestSeason: string;
  avgDailyBudgetUsd: number;
  recommendedDays: number;
  highlights: string[];
  accentColor: string;
  gradientFrom: string;
  gradientTo: string;
}

export interface UserProfile {
  id: string;
  fullName: string;
  email: string;
  homeCity: string;
  bio: string;
  avatarInitials: string;
  memberSince: string;
}

export interface UserSettings {
  preferredCurrency: CurrencyCode;
  distanceUnit: "km" | "mi";
  defaultPace: TravelPace;
  defaultInterests: string[];
  dietaryNotes: string;
  accessibilityNotes: string;
  notifications: {
    tripReminders: boolean;
    weatherAlerts: boolean;
    budgetThresholds: boolean;
    weeklyDigest: boolean;
  };
}

export interface AuthCredentials {
  email: string;
  password: string;
  rememberMe?: boolean;
}

export interface SignUpPayload {
  fullName: string;
  email: string;
  password: string;
  travelStyle: TravelPace;
}

export interface AuthResponse {
  access_token?: string;
  token_type?: string;
  user?: UserProfile;
  message?: string;
}

export interface ApiHealthResponse {
  status: string;
  message: string;
}

export interface TravelStats {
  totalTrips: number;
  upcomingTrips: number;
  countriesCount: number;
  totalBudgetAllocated: number;
  totalPlannedSpend: number;
  totalDaysPlanned: number;
}
