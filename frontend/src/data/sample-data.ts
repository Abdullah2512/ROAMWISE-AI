import { addDaysToIsoDate, calculateTripDays } from "@/lib/format";
import type {
  PopularDestination,
  Trip,
  TripPlanRequest,
  UserProfile,
  UserSettings,
} from "@/types/travel";

export const INTEREST_OPTIONS = [
  "Mountains & Glaciers",
  "Mughal & Heritage",
  "Local Food & Chai",
  "Lakes & Scenic Trails",
  "Bazaars & Handicrafts",
  "Karakoram & Scenic Drives",
  "Cultural Valleys",
  "Coastal & City Walks",
] as const;

export const POPULAR_DESTINATIONS: PopularDestination[] = [
  {
    slug: "hunza",
    name: "Hunza Valley",
    country: "Pakistan",
    region: "Gilgit-Baltistan",
    tagline: "Turquoise Attabad Lake, ancient forts, and Rakaposhi peaks.",
    bestSeason: "Apr – Oct",
    avgDailyBudgetUsd: 65,
    recommendedDays: 5,
    highlights: ["Attabad Lake", "Baltit & Altit Forts", "Passu Cones"],
    accentColor: "#0d6e6e",
    gradientFrom: "#132933",
    gradientTo: "#2d7d76",
  },
  {
    slug: "skardu",
    name: "Skardu & Deosai",
    country: "Pakistan",
    region: "Gilgit-Baltistan",
    tagline: "High-altitude Deosai plains, Shangrila Lake, and Shigar Fort.",
    bestSeason: "May – Sep",
    avgDailyBudgetUsd: 75,
    recommendedDays: 5,
    highlights: ["Shangrila Lake", "Deosai National Park", "Katpana Desert"],
    accentColor: "#2c5f8a",
    gradientFrom: "#142235",
    gradientTo: "#2c5f8a",
  },
  {
    slug: "swat",
    name: "Swat & Malam Jabba",
    country: "Pakistan",
    region: "Khyber Pakhtunkhwa",
    tagline: "Pine-covered slopes, Swat River, and emerald Kalam lakes.",
    bestSeason: "Apr – Oct",
    avgDailyBudgetUsd: 55,
    recommendedDays: 4,
    highlights: ["Malam Jabba", "Kalam & Ushu Forest", "Mahodand Lake"],
    accentColor: "#256358",
    gradientFrom: "#132933",
    gradientTo: "#2f6b63",
  },
  {
    slug: "naran",
    name: "Naran & Kaghan",
    country: "Pakistan",
    region: "Khyber Pakhtunkhwa",
    tagline: "Alpine Saif-ul-Muluk lake, Kunhar River, and Babusar Pass.",
    bestSeason: "May – Sep",
    avgDailyBudgetUsd: 55,
    recommendedDays: 3,
    highlights: ["Lake Saif-ul-Muluk", "Babusar Top", "Lulusar & Shogran"],
    accentColor: "#0d6e6e",
    gradientFrom: "#0f3d4c",
    gradientTo: "#22746c",
  },
  {
    slug: "islamabad",
    name: "Islamabad",
    country: "Pakistan",
    region: "Capital Territory",
    tagline: "Margalla Hills trails, Faisal Mosque, and leafy avenues.",
    bestSeason: "Oct – Apr",
    avgDailyBudgetUsd: 60,
    recommendedDays: 2,
    highlights: ["Faisal Mosque", "Daman-e-Koh & Trail 5", "Lok Virsa Museum"],
    accentColor: "#0d6e6e",
    gradientFrom: "#173244",
    gradientTo: "#0d6e6e",
  },
  {
    slug: "lahore",
    name: "Lahore",
    country: "Pakistan",
    region: "Punjab",
    tagline: "Mughal red sandstone, Walled City gates, and street food.",
    bestSeason: "Nov – Mar",
    avgDailyBudgetUsd: 50,
    recommendedDays: 3,
    highlights: ["Badshahi Mosque", "Lahore Fort", "Food Street & Shalimar"],
    accentColor: "#b44b36",
    gradientFrom: "#3d1d1b",
    gradientTo: "#b44b36",
  },
  {
    slug: "karachi",
    name: "Karachi",
    country: "Pakistan",
    region: "Sindh Coast",
    tagline: "Arabian Sea sunsets, sandstone heritage, and coastal seafood.",
    bestSeason: "Nov – Feb",
    avgDailyBudgetUsd: 55,
    recommendedDays: 3,
    highlights: ["Mazar-e-Quaid", "Clifton & Manora", "Mohatta Palace"],
    accentColor: "#c98324",
    gradientFrom: "#173244",
    gradientTo: "#c06c38",
  },
  {
    slug: "chitral",
    name: "Chitral & Kalash",
    country: "Pakistan",
    region: "Hindu Kush",
    tagline: "Kalash cultural valleys, Chitral Fort, and Tirich Mir views.",
    bestSeason: "May – Oct",
    avgDailyBudgetUsd: 65,
    recommendedDays: 4,
    highlights: ["Kalash Valleys", "Chitral Gol Park", "Shandur Pass"],
    accentColor: "#2c5f8a",
    gradientFrom: "#1d2d2c",
    gradientTo: "#2c5f8a",
  },
  {
    slug: "murree",
    name: "Murree & Galliyat",
    country: "Pakistan",
    region: "Punjab Hills",
    tagline: "Misty cedar ridges, colonial walks, and Nathia Gali trails.",
    bestSeason: "Mar – Nov",
    avgDailyBudgetUsd: 50,
    recommendedDays: 2,
    highlights: ["Nathia Gali Track", "Patriata Chairlift", "Mall Road"],
    accentColor: "#256358",
    gradientFrom: "#1f2e2e",
    gradientTo: "#256358",
  },
];

export const SAMPLE_TRIPS: Trip[] = [
  {
    id: "trip-hunza-karakoram",
    title: "Hunza & Attabad Karakoram Escape",
    destination: "Hunza Valley",
    country: "Pakistan",
    coverSlug: "hunza",
    startDate: "2027-05-14",
    endDate: "2027-05-17",
    status: "upcoming",
    budgetTotal: 95000,
    currency: "PKR",
    budgetTier: "comfort",
    travelersAdults: 2,
    travelersChildren: 0,
    pace: "balanced",
    interests: [
      "Mountains & Glaciers",
      "Karakoram & Scenic Drives",
      "Local Food & Chai",
    ],
    notes: "Fly ISB → Gilgit or drive via Babusar; sunrise at Eagle's Nest.",
    source: "sample",
    updatedAt: "2026-12-04T09:15:00Z",
    days: [
      {
        dayNumber: 1,
        date: "2027-05-14",
        theme: "Karimabad Forts & Duikar Sunset",
        neighborhood: "Karimabad & Duikar",
        weatherSummary: "17°C · Crisp Mountain Sun",
        activities: [
          {
            id: "act-hz-101",
            time: "09:30",
            title: "Check-in at Karimabad Valley Lodge",
            category: "stay",
            location: "Karimabad, Hunza",
            durationMinutes: 45,
            cost: 16500,
            booked: true,
            notes: "Rakaposhi terrace room reserved.",
            transitToNext: {
              mode: "walk",
              durationMinutes: 12,
              distanceLabel: "0.8 km",
              routeHint: "Cobbled bazaar path up to Baltit Fort",
            },
          },
          {
            id: "act-hz-102",
            time: "10:30",
            title: "Baltit Fort & Altit Heritage Walk",
            category: "culture",
            location: "Baltit & Altit, Hunza",
            durationMinutes: 150,
            cost: 3000,
            booked: false,
            notes: "Guided tour of 700-year-old Baltit Fort and Royal Garden.",
            transitToNext: {
              mode: "walk",
              durationMinutes: 10,
              distanceLabel: "0.6 km",
              routeHint: "Walk down to Kha Basi Café",
            },
          },
          {
            id: "act-hz-103",
            time: "13:30",
            title: "Apricot Cake, Chapshuro & Walnut Tea",
            category: "dining",
            location: "Altit Royal Garden Café",
            durationMinutes: 75,
            cost: 3800,
            booked: false,
            notes: "Try traditional Hunza diram fitti and buckwheat pancakes.",
            transitToNext: {
              mode: "taxi",
              durationMinutes: 20,
              distanceLabel: "7.5 km",
              routeHint: "4x4 jeep climb to Duikar viewpoint",
            },
          },
          {
            id: "act-hz-104",
            time: "17:15",
            title: "Eagle's Nest Golden Hour Panorama",
            category: "sightseeing",
            location: "Duikar, Upper Hunza",
            durationMinutes: 90,
            cost: 1500,
            booked: false,
            notes: "360° sunset view over Rakaposhi, Ultar, and Ladyfinger Peak.",
          },
        ],
      },
      {
        dayNumber: 2,
        date: "2027-05-15",
        theme: "Attabad Lake & Passu Glacier",
        neighborhood: "Gojal Valley",
        weatherSummary: "15°C · Clear Skies",
        activities: [
          {
            id: "act-hz-201",
            time: "08:30",
            title: "Attabad Lake Boat & Jet Ski Stop",
            category: "nature",
            location: "Attabad, Gojal",
            durationMinutes: 120,
            cost: 6500,
            booked: false,
            notes: "Morning calm gives the sharpest turquoise reflections.",
            transitToNext: {
              mode: "taxi",
              durationMinutes: 25,
              distanceLabel: "18 km",
              routeHint: "North on Karakoram Highway through tunnels",
            },
          },
          {
            id: "act-hz-202",
            time: "11:15",
            title: "Hussaini Suspension Bridge & Passu Cones",
            category: "sightseeing",
            location: "Passu, Upper Hunza",
            durationMinutes: 120,
            cost: 2000,
            booked: false,
            notes: "Photo stop at Passu Cathedral peaks and glacier viewpoint.",
            transitToNext: {
              mode: "taxi",
              durationMinutes: 15,
              distanceLabel: "11 km",
              routeHint: "Continue north to Passu Glacier Inn",
            },
          },
          {
            id: "act-hz-203",
            time: "13:45",
            title: "Yak Grill & Local Soup at Glacier Breeze",
            category: "dining",
            location: "Passu Village",
            durationMinutes: 75,
            cost: 4200,
            booked: false,
            notes: "Terrace seating facing Batura & Passu peaks.",
          },
        ],
      },
      {
        dayNumber: 3,
        date: "2027-05-16",
        theme: "Hooper Glacier & Nagar Valley",
        neighborhood: "Nagar & Hopper",
        weatherSummary: "14°C · Breezy",
        activities: [
          {
            id: "act-hz-301",
            time: "09:00",
            title: "Hooper Glacier Viewpoint Trail",
            category: "nature",
            location: "Hopar Valley, Nagar",
            durationMinutes: 150,
            cost: 2500,
            booked: false,
            notes: "Short trek along the black glacier moraine ridge.",
            transitToNext: {
              mode: "taxi",
              durationMinutes: 40,
              distanceLabel: "24 km",
              routeHint: "Return across Hunza River bridge to Karimabad",
            },
          },
          {
            id: "act-hz-302",
            time: "14:00",
            title: "Karimabad Gemstone & Wool Bazaar",
            category: "shopping",
            location: "Zero Point, Karimabad",
            durationMinutes: 90,
            cost: 8000,
            booked: false,
            notes: "Handwoven woolen caps, dried apricots, and walnut oil.",
          },
        ],
      },
    ],
  },
  {
    id: "trip-skardu-deosai",
    title: "Skardu & Deosai Alpine Loop",
    destination: "Skardu & Deosai",
    country: "Pakistan",
    coverSlug: "skardu",
    startDate: "2027-06-18",
    endDate: "2027-06-20",
    status: "planning",
    budgetTotal: 115000,
    currency: "PKR",
    budgetTier: "comfort",
    travelersAdults: 3,
    travelersChildren: 0,
    pace: "balanced",
    interests: [
      "Mountains & Glaciers",
      "Lakes & Scenic Trails",
      "Karakoram & Scenic Drives",
    ],
    notes: "4x4 Land Cruiser needed for Deosai Plains & Sheosar Lake.",
    source: "sample",
    updatedAt: "2026-12-03T16:40:00Z",
    days: [
      {
        dayNumber: 1,
        date: "2027-06-18",
        theme: "Shangrila & Upper Kachura Lake",
        neighborhood: "Kachura",
        weatherSummary: "19°C · Clear",
        activities: [
          {
            id: "act-sk-101",
            time: "10:00",
            title: "Lower Kachura (Shangrila) Lake Walk",
            category: "sightseeing",
            location: "Kachura, Skardu",
            durationMinutes: 90,
            cost: 4500,
            booked: false,
            notes: "Iconic pagoda roofs beside calm alpine water.",
            transitToNext: {
              mode: "taxi",
              durationMinutes: 15,
              distanceLabel: "5 km",
              routeHint: "Uphill pine road to Upper Kachura",
            },
          },
          {
            id: "act-sk-102",
            time: "12:15",
            title: "Upper Kachura Boating & Grilled Trout",
            category: "dining",
            location: "Upper Kachura Lake",
            durationMinutes: 120,
            cost: 6800,
            booked: false,
            notes: "Fresh river trout by the lakeside.",
          },
        ],
      },
      {
        dayNumber: 2,
        date: "2027-06-19",
        theme: "Deosai Plains & Sheosar Lake",
        neighborhood: "Deosai Plateau",
        weatherSummary: "11°C · Wildflower Breeze",
        activities: [
          {
            id: "act-sk-201",
            time: "07:30",
            title: "Satpara Lake & Deosai National Park Crossing",
            category: "nature",
            location: "Deosai Plains (4,114m)",
            durationMinutes: 300,
            cost: 18500,
            booked: true,
            notes: "4x4 jeep charter; stop at Bara Pani and Sheosar Lake.",
          },
        ],
      },
      {
        dayNumber: 3,
        date: "2027-06-20",
        theme: "Shigar Fort & Katpana Cold Desert",
        neighborhood: "Shigar Valley",
        weatherSummary: "21°C · Golden Sun",
        activities: [
          {
            id: "act-sk-301",
            time: "09:30",
            title: "400-Year-Old Shigar Fort Heritage Tour",
            category: "culture",
            location: "Shigar, Skardu",
            durationMinutes: 105,
            cost: 3200,
            booked: false,
            notes: "Restored Balti wood-and-stone palace.",
            transitToNext: {
              mode: "taxi",
              durationMinutes: 35,
              distanceLabel: "28 km",
              routeHint: "Cross Shigar Bridge toward Katpana dunes",
            },
          },
          {
            id: "act-sk-302",
            time: "16:30",
            title: "Katpana Cold Desert Sunset Dunes",
            category: "sightseeing",
            location: "Katpana, Skardu",
            durationMinutes: 90,
            cost: 0,
            booked: false,
            notes: "Snow-dusted peaks rising behind sand dunes.",
          },
        ],
      },
    ],
  },
  {
    id: "trip-lahore-islamabad",
    title: "Lahore Heritage & Islamabad Hills",
    destination: "Lahore",
    country: "Pakistan",
    coverSlug: "lahore",
    startDate: "2027-01-18",
    endDate: "2027-01-20",
    status: "upcoming",
    budgetTotal: 62000,
    currency: "PKR",
    budgetTier: "balanced",
    travelersAdults: 2,
    travelersChildren: 0,
    pace: "balanced",
    interests: [
      "Mughal & Heritage",
      "Local Food & Chai",
      "Bazaars & Handicrafts",
    ],
    notes: "Winter sunshine itinerary; take M-2 Motorway from Islamabad to Lahore.",
    source: "sample",
    updatedAt: "2026-12-01T11:20:00Z",
    days: [
      {
        dayNumber: 1,
        date: "2027-01-18",
        theme: "Walled City & Mughal Grandeur",
        neighborhood: "Androon Lahore",
        weatherSummary: "18°C · Winter Sun",
        activities: [
          {
            id: "act-lh-101",
            time: "09:30",
            title: "Lahore Fort, Sheesh Mahal & Badshahi Mosque",
            category: "culture",
            location: "Walled City, Lahore",
            durationMinutes: 180,
            cost: 2200,
            booked: false,
            notes: "Start at Alamgiri Gate before afternoon crowds.",
            transitToNext: {
              mode: "walk",
              durationMinutes: 8,
              distanceLabel: "0.5 km",
              routeHint: "Walk to Fort Road balcony row",
            },
          },
          {
            id: "act-lh-102",
            time: "13:00",
            title: "Karahi & Rooftop Views at Haveli Restaurant",
            category: "dining",
            location: "Fort Road Food Street, Lahore",
            durationMinutes: 90,
            cost: 6500,
            booked: true,
            notes: "Terrace table facing Badshahi Mosque domes.",
          },
        ],
      },
      {
        dayNumber: 2,
        date: "2027-01-19",
        theme: "Shalimar Gardens & Liberty Chai",
        neighborhood: "Shalimar & Gulberg",
        weatherSummary: "19°C · Clear",
        activities: [
          {
            id: "act-lh-201",
            time: "10:00",
            title: "Shalimar Mughal Gardens Stroll",
            category: "sightseeing",
            location: "G.T. Road, Lahore",
            durationMinutes: 110,
            cost: 1200,
            booked: false,
            notes: "Three terraced marble pavilions and fountains.",
            transitToNext: {
              mode: "taxi",
              durationMinutes: 25,
              distanceLabel: "11 km",
              routeHint: "Canal Bank Road to Gulberg",
            },
          },
          {
            id: "act-lh-202",
            time: "16:30",
            title: "Lakshmi Chowk & Gawalmandi Street Tasting",
            category: "dining",
            location: "Gawalmandi, Lahore",
            durationMinutes: 95,
            cost: 4200,
            booked: false,
            notes: "Tawa chicken, hareesa, and Kashmiri pink chai.",
          },
        ],
      },
    ],
  },
  {
    id: "trip-swat-naran",
    title: "Swat & Naran Alpine Circuit",
    destination: "Swat & Malam Jabba",
    country: "Pakistan",
    coverSlug: "swat",
    startDate: "2026-08-10",
    endDate: "2026-08-11",
    status: "completed",
    budgetTotal: 54000,
    currency: "PKR",
    budgetTier: "balanced",
    travelersAdults: 4,
    travelersChildren: 0,
    pace: "fast",
    interests: [
      "Lakes & Scenic Trails",
      "Mountains & Glaciers",
      "Local Food & Chai",
    ],
    notes: "Completed summer escape via Swat Motorway.",
    source: "sample",
    updatedAt: "2026-08-18T12:10:00Z",
    days: [
      {
        dayNumber: 1,
        date: "2026-08-10",
        theme: "Malam Jabba Ridge & Fizagat River",
        neighborhood: "Malam Jabba, Swat",
        weatherSummary: "20°C · Pine Mist",
        activities: [
          {
            id: "act-sw-101",
            time: "10:30",
            title: "Malam Jabba Chairlift & Zipline Ridge",
            category: "nature",
            location: "Malam Jabba, Swat",
            durationMinutes: 150,
            cost: 8000,
            booked: true,
            notes: "Panoramic Hindu Kush cedar ridges.",
            transitToNext: {
              mode: "taxi",
              durationMinutes: 45,
              distanceLabel: "28 km",
              routeHint: "Descend to Swat River road in Mingora",
            },
          },
          {
            id: "act-sw-102",
            time: "15:00",
            title: "Swat Museum & Riverside Trout Dinner",
            category: "dining",
            location: "Fizagat, Mingora",
            durationMinutes: 110,
            cost: 7500,
            booked: false,
            notes: "Gandhara sculptures followed by fresh Swat trout.",
          },
        ],
      },
      {
        dayNumber: 2,
        date: "2026-08-11",
        theme: "Kalam & Ushu Cedar Forest",
        neighborhood: "Kalam Valley",
        weatherSummary: "17°C · Sunny",
        activities: [
          {
            id: "act-sw-201",
            time: "09:00",
            title: "Ushu Forest & Mahodand Glacial Lake",
            category: "nature",
            location: "Kalam, Upper Swat",
            durationMinutes: 240,
            cost: 12000,
            booked: false,
            notes: "4x4 jeep track past cascading waterfalls.",
          },
        ],
      },
    ],
  },
];

export const DEFAULT_USER_PROFILE: UserProfile = {
  id: "user-amina-tariq",
  fullName: "Amina Tariq",
  email: "amina.tariq@roamwise.pk",
  homeCity: "Islamabad, PK (ISB)",
  bio: "Mountain traveler exploring the Karakoram, Swat valleys, and historic Mughal quarters across Pakistan.",
  avatarInitials: "AT",
  memberSince: "March 2025",
};

export const DEFAULT_USER_SETTINGS: UserSettings = {
  preferredCurrency: "PKR",
  distanceUnit: "km",
  defaultPace: "balanced",
  defaultInterests: [
    "Mountains & Glaciers",
    "Local Food & Chai",
    "Mughal & Heritage",
  ],
  dietaryNotes: "Halal local cuisine; specialty chai & regional breads.",
  accessibilityNotes: "Prefer 4x4 transport for high-altitude passes.",
  notifications: {
    tripReminders: true,
    weatherAlerts: true,
    budgetThresholds: true,
    weeklyDigest: false,
  },
};

export function inferCoverSlug(destination: string): string {
  const lower = destination.toLowerCase();
  if (lower.includes("hunza") || lower.includes("attabad") || lower.includes("passu") || lower.includes("gilgit")) {
    return "hunza";
  }
  if (lower.includes("skardu") || lower.includes("deosai") || lower.includes("shigar") || lower.includes("kachura")) {
    return "skardu";
  }
  if (lower.includes("islamabad") || lower.includes("margalla") || lower.includes("faisal")) {
    return "islamabad";
  }
  if (lower.includes("lahore") || lower.includes("badshahi") || lower.includes("walled city")) {
    return "lahore";
  }
  if (lower.includes("karachi") || lower.includes("clifton") || lower.includes("manora")) {
    return "karachi";
  }
  if (lower.includes("swat") || lower.includes("malam jabba") || lower.includes("kalam")) {
    return "swat";
  }
  if (lower.includes("naran") || lower.includes("kaghan") || lower.includes("saif") || lower.includes("babusar") || lower.includes("shogran")) {
    return "naran";
  }
  if (lower.includes("chitral") || lower.includes("kalash") || lower.includes("shandur")) {
    return "chitral";
  }
  if (lower.includes("murree") || lower.includes("nathia") || lower.includes("galliyat") || lower.includes("patriata")) {
    return "murree";
  }
  return "hunza";
}

/**
 * Builds an explicit local draft or sample template trip when the user chooses
 * to preview locally while FastAPI's AI planner endpoint is offline/unimplemented.
 */
export function buildSampleTemplateTrip(
  request: TripPlanRequest,
  source: "sample" | "draft" = "draft"
): Trip {
  const totalDays = Math.min(7, calculateTripDays(request.startDate, request.endDate));
  const dailyAllowance = Math.round(request.budgetTotal / Math.max(1, totalDays));
  const primaryCity = request.destination.split(",")[0].trim() || "Pakistan Route";
  const slug = inferCoverSlug(request.destination);

  const days = Array.from({ length: totalDays }, (_, idx) => {
    const dayNum = idx + 1;
    const date = addDaysToIsoDate(request.startDate, idx);
    if (source === "draft") {
      return {
        dayNumber: dayNum,
        date,
        theme: dayNum === 1 ? `Arrival & ${primaryCity} Orientation` : `Day ${dayNum} Exploration`,
        neighborhood: `${primaryCity} Center`,
        activities: [],
      };
    }

    const interestA = request.interests[0] || "Scenic Highlights";
    const interestB = request.interests[1] || "Local Food & Chai";

    return {
      dayNumber: dayNum,
      date,
      theme:
        dayNum === 1
          ? `${primaryCity} Arrival & Local Walk`
          : dayNum === totalDays
            ? `Morning Bazaar & Return`
            : `${interestA} & Scenic Stops`,
      neighborhood: `${primaryCity} Main Hub`,
      weatherSummary: "Sample Template · 19°C",
      activities: [
        {
          id: `tpl-${Date.now()}-${dayNum}-1`,
          time: "09:30",
          title: `${primaryCity} Morning Tour (${interestA})`,
          category: "sightseeing" as const,
          location: `${primaryCity}`,
          durationMinutes: 120,
          cost: Math.round(dailyAllowance * 0.25),
          booked: false,
          notes: "Sample template stop — customize times, venues, and costs directly.",
          transitToNext: {
            mode: "walk" as const,
            durationMinutes: 12,
            distanceLabel: "0.9 km",
            routeHint: "Short walk to nearby dining spot",
          },
        },
        {
          id: `tpl-${Date.now()}-${dayNum}-2`,
          time: "13:00",
          title: `Regional Lunch & Chai (${interestB})`,
          category: "dining" as const,
          location: `${primaryCity} Bazaar`,
          durationMinutes: 75,
          cost: Math.round(dailyAllowance * 0.25),
          booked: false,
          notes: "Sample dining block.",
          transitToNext: {
            mode: "taxi" as const,
            durationMinutes: 18,
            distanceLabel: "5.2 km",
            routeHint: "Local cab/jeep to afternoon viewpoint",
          },
        },
        {
          id: `tpl-${Date.now()}-${dayNum}-3`,
          time: "15:30",
          title: `Sunset Viewpoint & Heritage Stop`,
          category: "culture" as const,
          location: `${primaryCity} Ridge`,
          durationMinutes: 105,
          cost: Math.round(dailyAllowance * 0.2),
          booked: false,
          notes: "Ready for AI replanning once FastAPI /api/trips/plan is connected.",
        },
      ],
    };
  });

  return {
    id: `trip-${Date.now()}`,
    title: `${primaryCity} ${totalDays}-Day Tour`,
    destination: primaryCity,
    country: request.destination.includes(",")
      ? request.destination.split(",").slice(1).join(",").trim()
      : "Pakistan",
    coverSlug: slug,
    startDate: request.startDate,
    endDate: request.endDate,
    status: "planning",
    budgetTotal: request.budgetTotal,
    currency: request.currency,
    budgetTier: request.budgetTier,
    travelersAdults: request.travelersAdults,
    travelersChildren: request.travelersChildren,
    pace: request.pace,
    interests: request.interests,
    notes: request.notes,
    source,
    updatedAt: new Date().toISOString(),
    days,
  };
}
