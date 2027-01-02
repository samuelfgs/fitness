import React from "react";
import BottomNav from "@/components/BottomNav";
import { UserAvatar } from "@/components/UserAvatar";
import { createClient } from "@/lib/supabase/server";
import StatsCharts from "@/components/StatsCharts";
import { redirect } from "next/navigation";
import { cookies } from "next/headers";
import { db } from "@/lib/db";
import {
  activities as activitiesTable,
  foodLogs,
  profiles,
  waterLogs,
  weightMeasurements,
  workouts,
} from "@/lib/db/schema";
import { desc, eq } from "drizzle-orm";
import { formatDateKey, getValidTimezone } from "@/lib/utils";
import {
  WEIGHT_DISPLAY_UNIT_COOKIE,
  getValidWeightDisplayUnit,
} from "@/lib/weight";

export default async function StatsPage() {
  const supabase = await createClient();
  const cookieStore = await cookies();
  const timezone = getValidTimezone(cookieStore.get("user-timezone")?.value);
  const weightDisplayUnit = getValidWeightDisplayUnit(
    cookieStore.get(WEIGHT_DISPLAY_UNIT_COOKIE)?.value
  );

  if (!supabase) {
    return redirect("/");
  }

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return redirect("/");
  }

  const userName = user?.user_metadata?.full_name?.split(" ")[0] || "Atleta";
  const userAvatar =
    (user?.user_metadata?.avatar_url as string | undefined) || null;

  const [userWorkouts, userWeights, userFood, userWater, userProfile] =
    await Promise.all([
      db
        .select({
          id: workouts.id,
          duration: workouts.duration,
          calories: workouts.calories,
          startedAt: workouts.startedAt,
          activityName: activitiesTable.name,
        })
        .from(workouts)
        .innerJoin(activitiesTable, eq(workouts.activityId, activitiesTable.id))
        .where(eq(workouts.userId, user.id))
        .orderBy(desc(workouts.startedAt)),
      db
        .select()
        .from(weightMeasurements)
        .where(eq(weightMeasurements.userId, user.id))
        .orderBy(desc(weightMeasurements.date)),
      db
        .select({
          date: foodLogs.date,
          calories: foodLogs.totalCalories,
          protein: foodLogs.totalProtein,
        })
        .from(foodLogs)
        .where(eq(foodLogs.userId, user.id))
        .orderBy(desc(foodLogs.date)),
      db
        .select({
          date: waterLogs.date,
          amount: waterLogs.amount,
        })
        .from(waterLogs)
        .where(eq(waterLogs.userId, user.id))
        .orderBy(desc(waterLogs.date)),
      db.select().from(profiles).where(eq(profiles.id, user.id)).limit(1),
    ]);

  const profile = userProfile[0] || null;
  const todayKey = formatDateKey(new Date(), timezone);

  const activitiesData = userWorkouts.map((w) => ({
    id: w.id,
    dateKey: formatDateKey(w.startedAt || new Date(), timezone),
    durationMinutes: w.duration || 0,
    caloriesBurned: w.calories || 0,
    name: w.activityName,
  }));

  const weightsData = userWeights
    .filter((w) => w.weight !== null)
    .map((w) => ({
      id: w.id,
      dateKey: formatDateKey(w.date, timezone),
      weightKg: (w.weight ?? 0) / 1000,
      weightGrams: w.weight ?? 0,
    }));

  const caloriesByDayMap = new Map<string, { calories: number; protein: number }>();
  for (const row of userFood) {
    const key = formatDateKey(row.date, timezone);
    const curr = caloriesByDayMap.get(key) || { calories: 0, protein: 0 };
    curr.calories += row.calories;
    curr.protein += row.protein || 0;
    caloriesByDayMap.set(key, curr);
  }
  const foodByDay = Array.from(caloriesByDayMap.entries()).map(
    ([dateKey, v]) => ({ dateKey, ...v })
  );

  const waterByDayMap = new Map<string, number>();
  for (const row of userWater) {
    const key = formatDateKey(row.date, timezone);
    waterByDayMap.set(key, (waterByDayMap.get(key) || 0) + row.amount);
  }
  const waterByDay = Array.from(waterByDayMap.entries()).map(
    ([dateKey, amount]) => ({ dateKey, amount })
  );

  return (
    <div className="min-h-screen bg-background pb-32">
      <div className="max-w-md mx-auto pt-8 px-6 space-y-6">
        <header className="flex justify-between items-start">
          <div>
            <h1 className="text-3xl font-black text-foreground tracking-tight">
              Análise
            </h1>
            <p className="text-muted-foreground font-bold text-sm">
              Seus dados reais ao longo do tempo.
            </p>
          </div>
          <UserAvatar userAvatar={userAvatar} userName={userName} />
        </header>

        <StatsCharts
          todayKey={todayKey}
          weights={weightsData}
          activities={activitiesData}
          foodByDay={foodByDay}
          waterByDay={waterByDay}
          initialWeightUnit={weightDisplayUnit}
          goals={{
            desiredWeightKg: profile?.desiredWeight
              ? profile.desiredWeight / 1000
              : null,
            desiredWeightGrams: profile?.desiredWeight ?? null,
            kcalGoal: profile?.kcalGoal ?? 2000,
            waterGoal: profile?.waterGoal ?? 2000,
          }}
        />
      </div>
      <BottomNav />
    </div>
  );
}
