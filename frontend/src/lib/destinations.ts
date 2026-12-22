/**
 * Presentation helpers for destinations. These only map names to the
 * bundled photographs in /public/images/destinations; all destination and
 * tour data comes from the API.
 */

const ARTWORK_KEYWORDS: [string, string][] = [
  ["hunza", "hunza"],
  ["attabad", "hunza"],
  ["passu", "hunza"],
  ["khunjerab", "hunza"],
  ["gilgit", "hunza"],
  ["fairy meadows", "hunza"],
  ["phander", "hunza"],
  ["skardu", "skardu"],
  ["deosai", "skardu"],
  ["khaplu", "skardu"],
  ["shigar", "skardu"],
  ["swat", "swat"],
  ["kalam", "swat"],
  ["malam jabba", "swat"],
  ["naran", "naran"],
  ["kaghan", "naran"],
  ["shogran", "naran"],
  ["neelum", "naran"],
  ["chitral", "chitral"],
  ["kalash", "chitral"],
  ["murree", "murree"],
  ["nathia", "murree"],
  ["islamabad", "islamabad"],
  ["taxila", "islamabad"],
  ["lahore", "lahore"],
  ["multan", "lahore"],
  ["bahawalpur", "lahore"],
  ["peshawar", "lahore"],
  ["karachi", "karachi"],
  ["gwadar", "karachi"],
  ["hingol", "karachi"],
  ["mohenjo", "karachi"],
];

export function artworkSlugFor(name: string): string {
  const lower = name.toLowerCase();
  return ARTWORK_KEYWORDS.find(([keyword]) => lower.includes(keyword))?.[1] ?? "hunza";
}

/** Destinations accepted by the AI planner (backend PakistanDestination enum). */
export const PLANNER_DESTINATIONS = [
  "Islamabad",
  "Lahore",
  "Karachi",
  "Multan",
  "Peshawar",
  "Hunza Valley",
  "Skardu",
  "Gilgit",
  "Swat Valley",
  "Murree",
  "Naran",
  "Kaghan Valley",
  "Chitral",
  "Kalash Valley",
  "Fairy Meadows",
  "Deosai National Park",
  "Neelum Valley",
  "Shogran",
  "Khunjerab Pass",
  "Taxila",
  "Bahawalpur",
  "Gwadar",
  "Ziarat",
  "Mohenjo-daro",
  "Hingol National Park",
  "Khaplu",
  "Phander Valley",
] as const;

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
