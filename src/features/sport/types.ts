export const SPORT_TYPES = [
  "running",
  "trail_running",
  "cycling",
  "indoor_cycling",
  "swimming",
  "strength",
  "walking",
  "hiking",
  "multisport",
  "other",
] as const;

export type SportType = (typeof SPORT_TYPES)[number];

/** Unknown values are null, never zero. */
export type Activity = {
  id: string;
  title: string;
  sport: SportType;
  startAt: string;
  /** Local (Europe/Warsaw) calendar date, YYYY-MM-DD. */
  localDate: string;
  elapsedSec: number | null;
  movingSec: number | null;
  distanceM: number | null;
  avgHr: number | null;
  maxHr: number | null;
  elevationGainM: number | null;
  avgPowerW: number | null;
  /** Original provider subtype, e.g. treadmill_running or soccer. */
  sourceType: string | null;
  trainingEffectAerobic: number | null;
  trainingEffectAnaerobic: number | null;
  trainingLoad: number | null;
  /** Seconds in HR zones 1..5; null when not recorded. */
  zoneSec: number[] | null;
  source: "garmin";
};

export type HealthDay = {
  /** Sleep is assigned to the local wake date. */
  localDate: string;
  sleepSec: number | null;
  sleepScore: number | null;
  deepSec: number | null;
  remSec: number | null;
  lightSec: number | null;
  hrvStatus: string | null;
  hrvBaselineLow: number | null;
  hrvBaselineHigh: number | null;
  restingHr: number | null;
  avgStress: number | null;
  steps: number | null;
  stepGoal: number | null;
  stepDistanceM: number | null;
  hrvMs: number | null;
  bodyBatteryLatest: number | null;
  bodyBatteryMin: number | null;
  bodyBatteryMax: number | null;
  /** Body Battery is time-specific; never label it as "current". */
  bodyBatteryAt: string | null;
  /** Fell asleep / woke up (ISO UTC). The night may start after midnight. */
  sleepStartAt: string | null;
  sleepEndAt: string | null;
  /** Sparse Body Battery samples [epoch ms, level] of the Garmin day. */
  bodyBatterySamples: Array<[number, number]> | null;
  bodyBatteryCharged: number | null;
  bodyBatteryDrained: number | null;
};

export const RACE_LEG_SPORTS = ["swimming", "cycling", "running"] as const;
export type RaceLegSport = (typeof RACE_LEG_SPORTS)[number];

/** One discipline of a multisport race (e.g. the swim of a triathlon). Unknown = null. */
export type RaceLeg = {
  sport: RaceLegSport;
  distanceM: number | null;
  targetTimeSec: number | null;
};

export type Race = {
  id: string;
  title: string;
  sport: SportType;
  raceDate: string;
  location: string | null;
  distanceM: number | null;
  targetTimeSec: number | null;
  /** Per-discipline goals for multisport races; null when not set. */
  legs: RaceLeg[] | null;
};

export type Vo2Max = { value: number; observedAt: string };

export type SportDataset = {
  activities: Activity[];
  health: HealthDay[];
  races: Race[];
  vo2max: { running: Vo2Max | null; cycling: Vo2Max | null };
  /** First local date for which the sync is known to be complete. */
  coverageFrom: string | null;
  provenance: {
    source: string;
    asOf: string;
    mode: "demo" | "live";
  };
};
