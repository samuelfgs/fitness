export interface GarminDailySummaryV2 {
  calendarDate?: string;
  movement?: {
    steps?: { value?: number; goal?: number };
    distanceMeters?: number;
  };
  calories?: {
    total?: number;
    active?: number;
    bmr?: number;
    basal?: number;
    totalKilocalories?: number;
    activeKilocalories?: number;
    bmrKilocalories?: number;
  };
  heartRate?: {
    restingValue?: number;
    minValue?: number;
    maxValue?: number;
  };
  stress?: {
    avgLevel?: number;
    maxLevel?: number;
  };
  bodyBattery?: {
    maxValue?: number;
    minValue?: number;
    chargedValue?: number;
    drainedValue?: number;
    mostRecentValue?: number;
    latestValue?: number;
  };
  intensityMinutes?: {
    moderate?: number;
    vigorous?: number;
  };
  pulseOx?: {
    average?: number;
    lowest?: number;
  };
  respiration?: {
    average?: number;
    avgWakingRespirationValue?: number;
  };
  [key: string]: unknown;
}

export interface GarminDailySummaryV1 {
  calendarDate?: string;
  totalSteps?: number;
  dailyStepGoal?: number;
  totalDistanceMeters?: number;
  totalKilocalories?: number;
  activeKilocalories?: number;
  bmrKilocalories?: number;
  restingHeartRate?: number;
  minHeartRate?: number;
  maxHeartRate?: number;
  averageStressLevel?: number;
  maxStressLevel?: number;
  bodyBatteryHighestValue?: number;
  bodyBatteryLowestValue?: number;
  bodyBatteryChargedValue?: number;
  bodyBatteryDrainedValue?: number;
  bodyBatteryMostRecentValue?: number;
  moderateIntensityMinutes?: number;
  vigorousIntensityMinutes?: number;
  averageSpo2?: number;
  lowestSpo2?: number;
  averageRespirationValue?: number;
  avgWakingRespirationValue?: number;
  [key: string]: unknown;
}

export interface GarminActivityTypeDTO {
  typeId?: number;
  typeKey?: string;
  parentTypeId?: number;
}

export interface GarminActivitySummary {
  activityId?: number | string;
  activityName?: string;
  description?: string | null;
  startTimeLocal?: string;
  startTimeGMT?: string;
  activityType?: GarminActivityTypeDTO | string;
  duration?: number; // seconds
  elapsedDuration?: number; // seconds
  distance?: number; // meters
  elevationGain?: number; // meters
  elevationLoss?: number; // meters
  averageHR?: number;
  maxHR?: number;
  calories?: number; // kcal
  bmrCalories?: number;
  averageSpeed?: number; // m/s
  maxSpeed?: number; // m/s
  manualActivity?: boolean;
  isManualActivity?: boolean;
  locationName?: string | null;
  [key: string]: unknown;
}

export interface NormalizedDailySummary {
  localDate: string;
  steps: number | null;
  stepsGoal: number | null;
  distanceMeters: number | null;
  activeCalories: number | null;
  basalCalories: number | null;
  totalCalories: number | null;
  restingHr: number | null;
  minHr: number | null;
  maxHr: number | null;
  moderateIntensityMin: number | null;
  vigorousIntensityMin: number | null;
  avgStress: number | null;
  maxStress: number | null;
  bodyBatteryHigh: number | null;
  bodyBatteryLow: number | null;
  bodyBatteryCharged: number | null;
  bodyBatteryDrained: number | null;
  bodyBatteryLatest: number | null;
  avgSpo2: number | null;
  lowestSpo2: number | null;
  avgRespiration: number | null;
  rawPayload: Record<string, unknown>;
}

export interface NormalizedGarminWorkout {
  externalId: string;
  activitySlug: string;
  garminTypeKey: string;
  activityName: string;
  startedAt: Date;
  endedAt: Date | null;
  durationMinutes: number;
  calories: number | null;
  activeCalories: number | null;
  distanceMeters: number | null;
  elevationGainMeters: number | null;
  avgHeartRate: number | null;
  maxHeartRate: number | null;
  avgSpeedMps: number | null;
  description: string | null;
  details: Record<string, unknown>;
}
