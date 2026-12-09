import { z } from "zod";
import { locationKey } from "./locations";

export const MIN_TEAM_SIZE = 2;
export const MAX_TEAM_SIZE = 50;
const teamSize = z.number().int().min(MIN_TEAM_SIZE).max(MAX_TEAM_SIZE);

export const settingsSchema = z.object({
  eventName: z.string().trim().min(1).max(60),
  // People per team, for locations without a size of their own.
  teamSize,
  // People per team at each location, as last used to make teams (keyed by location name).
  teamSizes: z.record(z.string().max(40), teamSize),
  startingCoins: z.number().int().min(1).max(1_000_000),
  currency: z.string().trim().min(1).max(20),
  antiSnipeSeconds: z.number().int().min(0).max(60),
  defaultStartPrice: z.number().int().min(1),
  defaultStep: z.number().int().min(1),
  defaultDuration: z.number().int().min(5).max(3600),
  maxPerksPerTeam: z.number().int().min(0).max(50), // 0 = no limit
  locations: z.array(z.string().trim().min(1).max(40)).max(40), // empty = free text
});

export type Settings = z.infer<typeof settingsSchema>;

export const DEFAULT_SETTINGS: Settings = {
  eventName: "VP Village Social",
  teamSize: 8,
  teamSizes: {},
  startingCoins: 1000,
  currency: "coins",
  antiSnipeSeconds: 10,
  defaultStartPrice: 50,
  defaultStep: 10,
  defaultDuration: 45,
  maxPerksPerTeam: 0,
  locations: [],
};

// Default event names of earlier editions, replaced by the current default.
const RETIRED_NAMES = ["Diwali Perks Auction", "Christmas Perks Auction"];

// Stored settings are merged over the defaults, so new settings get sensible values
// without a migration and a bad stored value never breaks the app. (Settings that no
// longer exist, like the old team count, are dropped by the schema.)
export function withDefaults(stored: unknown): Settings {
  const merged = { ...DEFAULT_SETTINGS, ...(typeof stored === "object" && stored ? stored : {}) };
  if (RETIRED_NAMES.includes(merged.eventName)) merged.eventName = DEFAULT_SETTINGS.eventName;
  const parsed = settingsSchema.safeParse(merged);
  return parsed.success ? parsed.data : DEFAULT_SETTINGS;
}

// People per team at `location`.
export function teamSizeFor(settings: Pick<Settings, "teamSize" | "teamSizes">, location: string) {
  const key = locationKey(location);
  const own = Object.entries(settings.teamSizes).find(([name]) => locationKey(name) === key);
  return own ? own[1] : settings.teamSize;
}
