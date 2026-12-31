import { db } from "@/lib/db";
import {
  activities,
  dailyHealthSummaries,
  integrationConnections,
  syncRuns,
  workouts,
} from "@/lib/db/schema";
import { and, eq } from "drizzle-orm";
import { revalidateTag } from "next/cache";
import {
  addDaysToDateKey,
  DEFAULT_TIMEZONE,
  formatDateKey,
} from "@/lib/utils";
import { GarminPersonalClient } from "./client";
import {
  getActivityMetaBySlug,
  normalizeDailySummary,
  normalizeGarminActivity,
} from "./mapper";
import type { GarminDailySummaryV2 } from "./types";

export const GARMIN_PROVIDER = "garmin_personal";

const DEFAULT_ACTIVITY_FIELDS = [
  {
    name: "startedAt",
    label: "Início",
    type: "datetime-local",
    required: true,
    icon: "Calendar",
    color: "text-green-500",
  },
  {
    name: "duration",
    label: "Duração",
    type: "number",
    required: true,
    suffix: "min",
    icon: "Clock",
    color: "text-blue-500",
  },
  {
    name: "calories",
    label: "Calorias",
    type: "number",
    required: false,
    suffix: "kcal",
    icon: "Flame",
    color: "text-orange-500",
  },
  {
    name: "notes",
    label: "Notas",
    type: "textarea",
    required: false,
    icon: "StickyNote",
    color: "text-muted-foreground",
  },
];

async function ensureActivityForSlug(
  slug: string,
  garminTypeKey: string,
  cache: Map<string, string>
): Promise<string> {
  const cached = cache.get(slug);
  if (cached) return cached;

  const [existing] = await db
    .select({ id: activities.id })
    .from(activities)
    .where(eq(activities.slug, slug))
    .limit(1);

  if (existing) {
    cache.set(slug, existing.id);
    return existing.id;
  }

  const meta = getActivityMetaBySlug(slug);
  const [inserted] = await db
    .insert(activities)
    .values({
      name: meta.name,
      slug: meta.slug,
      icon: meta.icon,
      color: meta.color,
      garminTypeKey,
      fields: DEFAULT_ACTIVITY_FIELDS,
    })
    .onConflictDoUpdate({
      target: activities.slug,
      set: { garminTypeKey },
    })
    .returning({ id: activities.id });

  cache.set(slug, inserted.id);
  try {
    revalidateTag("activities", "max");
  } catch {
    // Ignore outside request cache context
  }
  return inserted.id;
}

export interface SyncGarminOptions {
  days?: number;
  trigger?: "manual" | "auto" | "backfill";
  timezone?: string;
}

export interface SyncGarminResult {
  success: boolean;
  summariesUpserted: number;
  workoutsUpserted: number;
  startDate: string;
  endDate: string;
  syncedAt: string;
}

export async function syncGarminForUser(
  userId: string,
  options: SyncGarminOptions = {}
): Promise<SyncGarminResult> {
  const timezone = options.timezone || DEFAULT_TIMEZONE;
  const days = Math.max(1, Math.min(28, Math.round(options.days ?? 3)));
  const trigger = options.trigger ?? "manual";

  const [connection] = await db
    .select()
    .from(integrationConnections)
    .where(
      and(
        eq(integrationConnections.userId, userId),
        eq(integrationConnections.provider, GARMIN_PROVIDER)
      )
    )
    .limit(1);

  const apiKey =
    connection?.apiKey?.trim() || process.env.GARMIN_PERSONAL_API_KEY?.trim();

  if (!apiKey) {
    throw new Error(
      "Garmin não configurado. Adicione sua Personal API Key em Meu Perfil."
    );
  }

  const [run] = await db
    .insert(syncRuns)
    .values({
      userId,
      provider: GARMIN_PROVIDER,
      trigger,
      status: "running",
    })
    .returning({ id: syncRuns.id });

  const todayKey = formatDateKey(new Date(), timezone);
  const startKey = addDaysToDateKey(todayKey, -(days - 1));

  const persistToken = async (token: string, expiresAt: Date) => {
    await db
      .insert(integrationConnections)
      .values({
        userId,
        provider: GARMIN_PROVIDER,
        status: "active",
        apiKey: connection?.apiKey || null,
        accessToken: token,
        accessTokenExpiresAt: expiresAt,
        updatedAt: new Date(),
      })
      .onConflictDoUpdate({
        target: [
          integrationConnections.userId,
          integrationConnections.provider,
        ],
        set: {
          accessToken: token,
          accessTokenExpiresAt: expiresAt,
          updatedAt: new Date(),
        },
      });
  };

  try {
    const client = new GarminPersonalClient({
      apiKey,
      cachedToken: connection?.accessToken,
      cachedTokenExpiresAt: connection?.accessTokenExpiresAt,
      onTokenRefreshed: persistToken,
    });

    // 1. Daily summaries v2 for full window
    let v2List: GarminDailySummaryV2[] = [];
    try {
      v2List = await client.getDailySummariesV2(startKey, todayKey);
    } catch (err) {
      console.warn("Garmin v2 dailysummaries warning:", err);
    }
    const v2ByDate = new Map<string, GarminDailySummaryV2>();
    for (const item of v2List) {
      if (item.calendarDate) {
        v2ByDate.set(item.calendarDate, item);
      }
    }

    // 2. Enrich dates with v1 summary (ensures basal/active/total kcal, step goal & distance)
    let summariesUpserted = 0;
    for (let i = 0; i < days; i++) {
      const dateKey = addDaysToDateKey(startKey, i);
      const v2 = v2ByDate.get(dateKey) || null;
      const needsV1 =
        days <= 7 ||
        i >= days - 3 ||
        !v2 ||
        (v2.calories?.bmrKilocalories == null &&
          v2.calories?.totalKilocalories == null);

      const v1 = needsV1 ? await client.getDailySummaryV1(dateKey) : null;
      if (!v2 && !v1) continue;

      const normalized = normalizeDailySummary(dateKey, v2, v1);

      await db
        .insert(dailyHealthSummaries)
        .values({
          userId,
          localDate: normalized.localDate,
          steps: normalized.steps,
          stepsGoal: normalized.stepsGoal,
          distanceMeters: normalized.distanceMeters,
          activeCalories: normalized.activeCalories,
          basalCalories: normalized.basalCalories,
          totalCalories: normalized.totalCalories,
          restingHr: normalized.restingHr,
          minHr: normalized.minHr,
          maxHr: normalized.maxHr,
          moderateIntensityMin: normalized.moderateIntensityMin,
          vigorousIntensityMin: normalized.vigorousIntensityMin,
          avgStress: normalized.avgStress,
          maxStress: normalized.maxStress,
          bodyBatteryHigh: normalized.bodyBatteryHigh,
          bodyBatteryLow: normalized.bodyBatteryLow,
          bodyBatteryCharged: normalized.bodyBatteryCharged,
          bodyBatteryDrained: normalized.bodyBatteryDrained,
          bodyBatteryLatest: normalized.bodyBatteryLatest,
          avgSpo2: normalized.avgSpo2,
          lowestSpo2: normalized.lowestSpo2,
          avgRespiration: normalized.avgRespiration,
          source: "garmin",
          rawPayload: normalized.rawPayload,
          updatedAt: new Date(),
        })
        .onConflictDoUpdate({
          target: [
            dailyHealthSummaries.userId,
            dailyHealthSummaries.localDate,
          ],
          set: {
            steps: normalized.steps,
            stepsGoal: normalized.stepsGoal,
            distanceMeters: normalized.distanceMeters,
            activeCalories: normalized.activeCalories,
            basalCalories: normalized.basalCalories,
            totalCalories: normalized.totalCalories,
            restingHr: normalized.restingHr,
            minHr: normalized.minHr,
            maxHr: normalized.maxHr,
            moderateIntensityMin: normalized.moderateIntensityMin,
            vigorousIntensityMin: normalized.vigorousIntensityMin,
            avgStress: normalized.avgStress,
            maxStress: normalized.maxStress,
            bodyBatteryHigh: normalized.bodyBatteryHigh,
            bodyBatteryLow: normalized.bodyBatteryLow,
            bodyBatteryCharged: normalized.bodyBatteryCharged,
            bodyBatteryDrained: normalized.bodyBatteryDrained,
            bodyBatteryLatest: normalized.bodyBatteryLatest,
            avgSpo2: normalized.avgSpo2,
            lowestSpo2: normalized.lowestSpo2,
            avgRespiration: normalized.avgRespiration,
            source: "garmin",
            rawPayload: normalized.rawPayload,
            updatedAt: new Date(),
          },
        });
      summariesUpserted++;
    }

    // 3. Activities / workouts
    const rawActivities = await client.searchActivities({
      start: 0,
      limit: 50,
      startDate: startKey,
      endDate: todayKey,
    });

    const activityIdCache = new Map<string, string>();
    let workoutsUpserted = 0;

    for (const rawAct of rawActivities) {
      const normalized = normalizeGarminActivity(rawAct, timezone);
      if (!normalized) continue;

      const activityId = await ensureActivityForSlug(
        normalized.activitySlug,
        normalized.garminTypeKey,
        activityIdCache
      );

      await db
        .insert(workouts)
        .values({
          userId,
          activityId,
          source: "garmin",
          externalId: normalized.externalId,
          duration: normalized.durationMinutes,
          calories: normalized.calories,
          activeCalories: normalized.activeCalories,
          distanceMeters: normalized.distanceMeters,
          elevationGainMeters: normalized.elevationGainMeters,
          avgHeartRate: normalized.avgHeartRate,
          maxHeartRate: normalized.maxHeartRate,
          avgSpeedMps: normalized.avgSpeedMps,
          startedAt: normalized.startedAt,
          endedAt: normalized.endedAt,
          description: normalized.description,
          details: normalized.details,
          updatedAt: new Date(),
        })
        .onConflictDoUpdate({
          target: [workouts.userId, workouts.source, workouts.externalId],
          set: {
            activityId,
            duration: normalized.durationMinutes,
            calories: normalized.calories,
            activeCalories: normalized.activeCalories,
            distanceMeters: normalized.distanceMeters,
            elevationGainMeters: normalized.elevationGainMeters,
            avgHeartRate: normalized.avgHeartRate,
            maxHeartRate: normalized.maxHeartRate,
            avgSpeedMps: normalized.avgSpeedMps,
            startedAt: normalized.startedAt,
            endedAt: normalized.endedAt,
            description: normalized.description,
            details: normalized.details,
            updatedAt: new Date(),
          },
        });
      workoutsUpserted++;
    }

    const syncedAt = new Date();
    await db
      .insert(integrationConnections)
      .values({
        userId,
        provider: GARMIN_PROVIDER,
        status: "active",
        apiKey: connection?.apiKey || null,
        lastSyncAt: syncedAt,
        lastError: null,
        updatedAt: syncedAt,
      })
      .onConflictDoUpdate({
        target: [
          integrationConnections.userId,
          integrationConnections.provider,
        ],
        set: {
          status: "active",
          lastSyncAt: syncedAt,
          lastError: null,
          updatedAt: syncedAt,
        },
      });

    await db
      .update(syncRuns)
      .set({
        status: "success",
        finishedAt: syncedAt,
        summariesUpserted,
        workoutsUpserted,
      })
      .where(eq(syncRuns.id, run.id));

    return {
      success: true,
      summariesUpserted,
      workoutsUpserted,
      startDate: startKey,
      endDate: todayKey,
      syncedAt: syncedAt.toISOString(),
    };
  } catch (err: unknown) {
    const message =
      err instanceof Error ? err.message : "Erro desconhecido no sync Garmin.";

    await db
      .update(syncRuns)
      .set({
        status: "error",
        finishedAt: new Date(),
        errorMessage: message,
      })
      .where(eq(syncRuns.id, run.id));

    await db
      .insert(integrationConnections)
      .values({
        userId,
        provider: GARMIN_PROVIDER,
        status: "error",
        apiKey: connection?.apiKey || null,
        lastError: message,
        updatedAt: new Date(),
      })
      .onConflictDoUpdate({
        target: [
          integrationConnections.userId,
          integrationConnections.provider,
        ],
        set: {
          status: "error",
          lastError: message,
          updatedAt: new Date(),
        },
      });

    throw err;
  }
}
