import { addDays, weekStartOf } from "./calculations";
import type {
  Activity,
  HealthDay,
  Race,
  SportDataset,
  SportType,
} from "./types";

/**
 * SYNTHETIC demo data. Generated deterministically from the reference date so
 * the UI can be reviewed without a Garmin connection. Never mixed with live
 * data and always shown behind a visible "demo" banner (AGENTS.md: demo mode
 * must be labeled and isolated).
 */

function mulberry32(seed: number) {
  let a = seed;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

type Template = {
  sport: SportType;
  title: string;
  minutes: [number, number];
  /** km (or m for swimming) as [min, max]; null = no distance (strength). */
  distance: [number, number] | null;
  hr: [number, number];
  elevation: [number, number] | null;
  skip: number;
};

// Index 0 = Monday.
const WEEK: Template[][] = [
  [{ sport: "strength", title: "Strength A", minutes: [40, 55], distance: null, hr: [100, 115], elevation: null, skip: 0.3 }],
  [{ sport: "running", title: "Easy run", minutes: [40, 52], distance: [7.2, 9.4], hr: [128, 140], elevation: [30, 90], skip: 0.15 }],
  [{ sport: "indoor_cycling", title: "Indoor ride", minutes: [45, 65], distance: [22, 32], hr: [132, 148], elevation: null, skip: 0.3 }],
  [{ sport: "swimming", title: "Technique swim", minutes: [32, 45], distance: [1200, 1800], hr: [108, 125], elevation: null, skip: 0.4 }],
  [{ sport: "strength", title: "Strength B", minutes: [35, 50], distance: null, hr: [98, 112], elevation: null, skip: 0.55 }],
  [{ sport: "cycling", title: "Long ride", minutes: [95, 150], distance: [30, 48], hr: [128, 142], elevation: [180, 420], skip: 0.3 }],
  [{ sport: "running", title: "Long run", minutes: [70, 105], distance: [12, 19], hr: [134, 146], elevation: [60, 180], skip: 0.12 }],
];

function between(rand: () => number, [min, max]: [number, number]) {
  return min + rand() * (max - min);
}

function buildActivities(today: string, rand: () => number): Activity[] {
  // From the start of last year, so year-boundary views (last 12 months, previous year) are never empty.
  const first = weekStartOf(`${Number(today.slice(0, 4)) - 1}-01-01`);
  const activities: Activity[] = [];
  for (let date = first; date <= today; date = addDays(date, 1)) {
    const dow = (new Date(`${date}T00:00:00Z`).getUTCDay() + 6) % 7;
    for (const template of WEEK[dow]!) {
      if (rand() < template.skip) continue;
      const minutes = between(rand, template.minutes);
      const distance = template.distance ? between(rand, template.distance) : null;
      const swim = template.sport === "swimming";
      activities.push({
        id: `demo-${date}-${template.sport}`,
        title: template.title,
        sport: template.sport,
        startAt: `${date}T06:30:00Z`,
        localDate: date,
        elapsedSec: Math.round(minutes * 60),
        movingSec: Math.round(minutes * 60 * 0.97),
        distanceM:
          distance == null ? null : Math.round(swim ? distance : distance * 1000),
        avgHr: Math.round(between(rand, template.hr)),
        maxHr: Math.round(between(rand, template.hr) + 18),
        elevationGainM: template.elevation
          ? Math.round(between(rand, template.elevation))
          : null,
        avgPowerW:
          template.sport === "cycling" || template.sport === "indoor_cycling"
            ? Math.round(between(rand, [140, 190]))
            : null,
        sourceType: template.sport,
        trainingEffectAerobic: Math.round(between(rand, [1.8, 4.2]) * 10) / 10,
        trainingEffectAnaerobic:
          template.sport === "strength" ? Math.round(between(rand, [0.5, 2.5]) * 10) / 10 : null,
        trainingLoad: Math.round(between(rand, [30, 160])),
        zoneSec: zonesFor(rand, template.sport, Math.round(minutes * 60)),
        source: "garmin",
      });
    }
  }
  return activities;
}

/** Share of time per HR zone, depending on how hard the sport usually is. */
function zonesFor(rand: () => number, sport: SportType, totalSec: number) {
  const weights =
    sport === "strength"
      ? [0.55, 0.35, 0.1, 0, 0]
      : sport === "swimming"
        ? [0.2, 0.6, 0.2, 0, 0]
        : [0.12, 0.6, 0.22, 0.06, 0];
  const jittered = weights.map((w) => (w === 0 ? 0 : w * (0.8 + rand() * 0.4)));
  const sum = jittered.reduce((a, b) => a + b, 0);
  return jittered.map((w) => Math.round((w / sum) * totalSec));
}

/**
 * Synthetic sleep window (falls asleep ~23:30 local, wakes ~06:30) and a few sparse
 * Body Battery samples; some days have no samples at all (stays missing).
 */
function demoSleepAndBattery(i: number, localDate: string, rand: () => number) {
  const t = (date: string, hhmm: string) => Date.parse(`${date}T${hhmm}:00Z`);
  const wake = t(localDate, "05:40");
  const base = {
    sleepStartAt: new Date(t(addDays(localDate, -1), "22:30")).toISOString(),
    sleepEndAt: new Date(wake).toISOString(),
  };
  if (i % 11 === 4) {
    return { ...base, bodyBatterySamples: null, bodyBatteryCharged: null, bodyBatteryDrained: null };
  }
  const peak = Math.round(65 + rand() * 33);
  const drained = Math.round(45 + rand() * 35);
  const levels: Array<[string, number]> = [
    ["05:50", peak],
    ["09:30", Math.round(peak - drained * 0.35)],
    ["14:00", Math.round(peak - drained * 0.6)],
    ["20:30", Math.max(5, Math.round(peak - drained * 0.95))],
    ["22:20", Math.max(5, peak - drained)],
  ];
  return {
    ...base,
    bodyBatterySamples: levels.map(([hhmm, level]) => [t(localDate, hhmm), level] as [number, number]),
    bodyBatteryCharged: Math.round(10 + rand() * 25),
    bodyBatteryDrained: drained,
  };
}

function buildHealth(today: string, rand: () => number): HealthDay[] {
  const days: HealthDay[] = [];
  for (let i = 89; i >= 0; i -= 1) {
    const localDate = addDays(today, -i);
    const steps = i % 17 === 3 ? null : Math.round(3500 + rand() * 10500);
    const sleepSec = Math.round((5.4 + rand() * 2.4) * 3600);
    const deep = Math.round(sleepSec * (0.14 + rand() * 0.05));
    const rem = Math.round(sleepSec * (0.17 + rand() * 0.06));
    days.push({
      localDate,
      sleepSec,
      sleepScore: Math.round(55 + (sleepSec / 3600 - 5.4) * 12 + rand() * 8),
      deepSec: deep,
      remSec: rem,
      lightSec: sleepSec - deep - rem,
      hrvStatus: i % 13 === 5 ? null : "BALANCED",
      hrvBaselineLow: i % 13 === 5 ? null : 58,
      hrvBaselineHigh: i % 13 === 5 ? null : 76,
      restingHr: Math.round(44 + rand() * 4),
      avgStress: Math.round(18 + rand() * 18),
      steps,
      stepGoal: 8000,
      stepDistanceM: steps != null ? Math.round(steps * 0.78) : null,
      // Some nights have no HRV: shown as missing, never interpolated.
      hrvMs: i % 13 === 5 ? null : Math.round(60 + rand() * 18),
      bodyBatteryLatest: Math.round(45 + rand() * 50),
      bodyBatteryMin: Math.round(10 + rand() * 20),
      bodyBatteryMax: Math.round(80 + rand() * 18),
      bodyBatteryAt: `${localDate}T06:45:00Z`,
      ...demoSleepAndBattery(i, localDate, rand),
    });
  }
  return days;
}

function buildRaces(today: string): Race[] {
  return [
    { id: "demo-race-1", title: "Demo Half Marathon", sport: "running", raceDate: addDays(today, 84), location: "Poznań", distanceM: 21_097, targetTimeSec: 6_000, legs: null },
    { id: "demo-race-2", title: "Demo Marathon", sport: "running", raceDate: addDays(today, 189), location: "Warszawa", distanceM: 42_195, targetTimeSec: 13_200, legs: null },
    { id: "demo-race-3", title: "Demo 10 km", sport: "running", raceDate: addDays(today, -70), location: "Poznań", distanceM: 10_000, targetTimeSec: 2_700, legs: null },
    { id: "demo-race-4", title: "Demo Triathlon 70.3", sport: "multisport", raceDate: addDays(today, 150), location: "Gdynia", distanceM: 113_000, targetTimeSec: null, legs: [
      { sport: "swimming", distanceM: 1_900, targetTimeSec: 2_400 },
      { sport: "cycling", distanceM: 90_000, targetTimeSec: 9_900 },
      { sport: "running", distanceM: 21_100, targetTimeSec: 6_300 },
    ] },
  ];
}

export function buildDemoSportDataset(today: string): SportDataset {
  const rand = mulberry32(Number(today.replaceAll("-", "")));
  const activities = buildActivities(today, rand);
  return {
    activities,
    health: buildHealth(today, rand),
    races: buildRaces(today),
    vo2max: {
      running: { value: 54, observedAt: `${today}T06:00:00Z` },
      cycling: null,
    },
    coverageFrom: `${Number(today.slice(0, 4)) - 1}-01-01`,
    provenance: {
      source: "Synthetic demo data",
      asOf: `${today}T12:00:00Z`,
      mode: "demo",
    },
  };
}
