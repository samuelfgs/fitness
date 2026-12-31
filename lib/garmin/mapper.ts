import { localDateTimeToUTC } from "@/lib/utils";
import type {
  GarminActivitySummary,
  GarminDailySummaryV1,
  GarminDailySummaryV2,
  NormalizedDailySummary,
  NormalizedGarminWorkout,
} from "./types";

function intOrNull(value: unknown): number | null {
  const n = Number(value);
  return typeof value === "number" || typeof value === "string"
    ? Number.isFinite(n)
      ? Math.round(n)
      : null
    : null;
}

function realOrNull(value: unknown): number | null {
  const n = Number(value);
  return typeof value === "number" || typeof value === "string"
    ? Number.isFinite(n)
      ? Math.round(n * 100) / 100
      : null
    : null;
}

export function normalizeDailySummary(
  localDate: string,
  v2?: GarminDailySummaryV2 | null,
  v1?: GarminDailySummaryV1 | null
): NormalizedDailySummary {
  const basalCalories =
    intOrNull(v1?.bmrKilocalories) ??
    intOrNull(v2?.calories?.bmrKilocalories) ??
    intOrNull(v2?.calories?.bmr) ??
    intOrNull(v2?.calories?.basal);

  const activeCalories =
    intOrNull(v1?.activeKilocalories) ??
    intOrNull(v2?.calories?.activeKilocalories) ??
    intOrNull(v2?.calories?.active);

  const explicitTotal =
    intOrNull(v1?.totalKilocalories) ??
    intOrNull(v2?.calories?.totalKilocalories) ??
    intOrNull(v2?.calories?.total);

  const totalCalories =
    explicitTotal ??
    (basalCalories !== null || activeCalories !== null
      ? (basalCalories ?? 0) + (activeCalories ?? 0)
      : null);

  return {
    localDate,
    steps: intOrNull(v1?.totalSteps) ?? intOrNull(v2?.movement?.steps?.value),
    stepsGoal:
      intOrNull(v1?.dailyStepGoal) ?? intOrNull(v2?.movement?.steps?.goal),
    distanceMeters:
      intOrNull(v1?.totalDistanceMeters) ??
      intOrNull(v2?.movement?.distanceMeters),
    activeCalories,
    basalCalories,
    totalCalories,
    restingHr:
      intOrNull(v1?.restingHeartRate) ??
      intOrNull(v2?.heartRate?.restingValue),
    minHr: intOrNull(v1?.minHeartRate) ?? intOrNull(v2?.heartRate?.minValue),
    maxHr: intOrNull(v1?.maxHeartRate) ?? intOrNull(v2?.heartRate?.maxValue),
    moderateIntensityMin:
      intOrNull(v1?.moderateIntensityMinutes) ??
      intOrNull(v2?.intensityMinutes?.moderate),
    vigorousIntensityMin:
      intOrNull(v1?.vigorousIntensityMinutes) ??
      intOrNull(v2?.intensityMinutes?.vigorous),
    avgStress:
      intOrNull(v1?.averageStressLevel) ?? intOrNull(v2?.stress?.avgLevel),
    maxStress:
      intOrNull(v1?.maxStressLevel) ?? intOrNull(v2?.stress?.maxLevel),
    bodyBatteryHigh:
      intOrNull(v1?.bodyBatteryHighestValue) ??
      intOrNull(v2?.bodyBattery?.maxValue),
    bodyBatteryLow:
      intOrNull(v1?.bodyBatteryLowestValue) ??
      intOrNull(v2?.bodyBattery?.minValue),
    bodyBatteryCharged:
      intOrNull(v1?.bodyBatteryChargedValue) ??
      intOrNull(v2?.bodyBattery?.chargedValue),
    bodyBatteryDrained:
      intOrNull(v1?.bodyBatteryDrainedValue) ??
      intOrNull(v2?.bodyBattery?.drainedValue),
    bodyBatteryLatest:
      intOrNull(v1?.bodyBatteryMostRecentValue) ??
      intOrNull(v2?.bodyBattery?.mostRecentValue) ??
      intOrNull(v2?.bodyBattery?.latestValue),
    avgSpo2: realOrNull(v1?.averageSpo2) ?? realOrNull(v2?.pulseOx?.average),
    lowestSpo2: realOrNull(v1?.lowestSpo2) ?? realOrNull(v2?.pulseOx?.lowest),
    avgRespiration:
      realOrNull(v1?.averageRespirationValue) ??
      realOrNull(v1?.avgWakingRespirationValue) ??
      realOrNull(v2?.respiration?.average) ??
      realOrNull(v2?.respiration?.avgWakingRespirationValue),
    rawPayload: {
      ...(v2 ? { v2 } : {}),
      ...(v1 ? { v1 } : {}),
    },
  };
}

export interface MappedActivityMeta {
  slug: string;
  name: string;
  icon: string;
  color: string;
}

const ACTIVITY_META_MAP: Record<string, MappedActivityMeta> = {
  running: {
    slug: "running",
    name: "Corrida",
    icon: "Footprints",
    color: "text-orange-500 bg-orange-500/10",
  },
  swimming: {
    slug: "swimming",
    name: "Natação",
    icon: "Waves",
    color: "text-cyan-500 bg-cyan-500/10",
  },
  tennis: {
    slug: "tennis",
    name: "Tênis",
    icon: "Tennis",
    color: "text-yellow-500 bg-yellow-500/10",
  },
  weightlifting: {
    slug: "weightlifting",
    name: "Musculação",
    icon: "Dumbbell",
    color: "text-stone-400 bg-stone-500/10",
  },
  cycling: {
    slug: "cycling",
    name: "Ciclismo",
    icon: "Bike",
    color: "text-blue-500 bg-blue-500/10",
  },
  walking: {
    slug: "walking",
    name: "Caminhada",
    icon: "Footprints",
    color: "text-emerald-500 bg-emerald-500/10",
  },
  hiit: {
    slug: "hiit",
    name: "HIIT",
    icon: "Flame",
    color: "text-red-500 bg-red-500/10",
  },
  yoga: {
    slug: "yoga",
    name: "Yoga",
    icon: "Activity",
    color: "text-purple-500 bg-purple-500/10",
  },
  other: {
    slug: "other",
    name: "Outro",
    icon: "MoreHorizontal",
    color: "text-gray-400 bg-gray-500/10",
  },
};

export function mapGarminActivityType(
  rawTypeKey?: string | null
): MappedActivityMeta {
  const key = (rawTypeKey || "").toLowerCase();
  if (key.includes("run") || key.includes("jog")) return ACTIVITY_META_MAP.running;
  if (key.includes("swim")) return ACTIVITY_META_MAP.swimming;
  if (key.includes("tennis") || key.includes("padel") || key.includes("pickleball")) {
    return ACTIVITY_META_MAP.tennis;
  }
  if (
    key.includes("strength") ||
    key.includes("weight") ||
    key.includes("gym")
  ) {
    return ACTIVITY_META_MAP.weightlifting;
  }
  if (key.includes("cycl") || key.includes("bik")) return ACTIVITY_META_MAP.cycling;
  if (key.includes("walk") || key.includes("hik")) return ACTIVITY_META_MAP.walking;
  if (key.includes("hiit") || key.includes("cardio") || key.includes("cross")) {
    return ACTIVITY_META_MAP.hiit;
  }
  if (key.includes("yoga") || key.includes("pilates") || key.includes("breath")) {
    return ACTIVITY_META_MAP.yoga;
  }
  return ACTIVITY_META_MAP.other;
}

export function getActivityMetaBySlug(slug: string): MappedActivityMeta {
  return ACTIVITY_META_MAP[slug] || ACTIVITY_META_MAP.other;
}

export function parseGarminTimestamp(
  startTimeGMT?: string | null,
  startTimeLocal?: string | null,
  timezone: string = "America/Sao_Paulo"
): Date {
  if (startTimeGMT) {
    const normalized = startTimeGMT.trim().replace(" ", "T");
    const withZ = /[zZ]$|[+-]\d{2}:\d{2}$/.test(normalized)
      ? normalized
      : `${normalized}Z`;
    const parsed = new Date(withZ);
    if (!Number.isNaN(parsed.getTime())) return parsed;
  }

  if (startTimeLocal) {
    const normalized = startTimeLocal.trim().replace(" ", "T");
    if (/[zZ]$|[+-]\d{2}:\d{2}$/.test(normalized)) {
      const parsed = new Date(normalized);
      if (!Number.isNaN(parsed.getTime())) return parsed;
    }
    const [datePart, timePart = "00:00:00"] = normalized.split("T");
    if (/^\d{4}-\d{2}-\d{2}$/.test(datePart)) {
      return localDateTimeToUTC(datePart, timePart, timezone);
    }
  }

  return new Date();
}

export function normalizeGarminActivity(
  a: GarminActivitySummary,
  timezone: string
): NormalizedGarminWorkout | null {
  if (a.activityId === undefined || a.activityId === null) return null;

  const garminTypeKey =
    typeof a.activityType === "object" && a.activityType?.typeKey
      ? a.activityType.typeKey
      : typeof a.activityType === "string"
        ? a.activityType
        : "other";

  const meta = mapGarminActivityType(garminTypeKey);
  const startedAt = parseGarminTimestamp(
    a.startTimeGMT,
    a.startTimeLocal,
    timezone
  );

  const durationSec =
    typeof a.duration === "number" && Number.isFinite(a.duration)
      ? a.duration
      : typeof a.elapsedDuration === "number" &&
          Number.isFinite(a.elapsedDuration)
        ? a.elapsedDuration
        : 0;

  const endedAt =
    durationSec > 0 ? new Date(startedAt.getTime() + durationSec * 1000) : null;

  const calories = intOrNull(a.calories);
  const bmrCalories = intOrNull(a.bmrCalories);
  const activeCalories =
    calories !== null && bmrCalories !== null
      ? Math.max(0, calories - bmrCalories)
      : calories;

  return {
    externalId: String(a.activityId),
    activitySlug: meta.slug,
    garminTypeKey,
    activityName:
      typeof a.activityName === "string" && a.activityName.trim()
        ? a.activityName.trim()
        : meta.name,
    startedAt,
    endedAt,
    durationMinutes: Math.max(1, Math.round(durationSec / 60)),
    calories,
    activeCalories,
    distanceMeters: intOrNull(a.distance),
    elevationGainMeters: intOrNull(a.elevationGain),
    avgHeartRate: intOrNull(a.averageHR),
    maxHeartRate: intOrNull(a.maxHR),
    avgSpeedMps: realOrNull(a.averageSpeed),
    description:
      typeof a.description === "string" && a.description.trim()
        ? a.description.trim()
        : null,
    details: {
      garminActivityName: a.activityName || meta.name,
      garminTypeKey,
      ...(a.locationName ? { locationName: a.locationName } : {}),
    },
  };
}
