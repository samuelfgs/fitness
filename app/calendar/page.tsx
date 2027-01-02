import React from "react";
import {
  Activity,
  WeightEntry,
  ActivityType,
  FoodItemData,
  FoodLogEntry,
  WaterLogEntry,
  StepsLogEntry,
} from "@/lib/types";
import BottomNav from "@/components/BottomNav";
import { createClient } from "@/lib/supabase/server";
import CalendarView from "@/components/CalendarView";
import { db } from "@/lib/db";
import {
  weightMeasurements,
  workouts,
  activities as activitiesSchema,
  foodLogs,
  waterLogs,
  stepsLogs,
} from "@/lib/db/schema";
import { desc, eq } from "drizzle-orm";
import { redirect } from "next/navigation";
import { cookies } from "next/headers";
import { getValidTimezone } from "@/lib/utils";
import {
  WEIGHT_DISPLAY_UNIT_COOKIE,
  getValidWeightDisplayUnit,
} from "@/lib/weight";

export default async function CalendarPage() {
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

  if (!db || typeof db.select !== "function") {
    throw new Error("Service unavailable");
  }

  const userName = user?.user_metadata?.full_name?.split(" ")[0] || "Atleta";
  const userAvatar =
    (user?.user_metadata?.avatar_url as string | undefined) || null;

  const [userWorkouts, userWeights, userFood, userWater, userSteps] =
    await Promise.all([
      db
        .select({
          id: workouts.id,
          duration: workouts.duration,
          calories: workouts.calories,
          startedAt: workouts.startedAt,
          description: workouts.description,
          details: workouts.details,
          activityName: activitiesSchema.name,
          activitySlug: activitiesSchema.slug,
        })
        .from(workouts)
        .innerJoin(
          activitiesSchema,
          eq(workouts.activityId, activitiesSchema.id)
        )
        .where(eq(workouts.userId, user.id))
        .orderBy(desc(workouts.startedAt)),

      db
        .select()
        .from(weightMeasurements)
        .where(eq(weightMeasurements.userId, user.id))
        .orderBy(desc(weightMeasurements.date)),

      db
        .select()
        .from(foodLogs)
        .where(eq(foodLogs.userId, user.id))
        .orderBy(desc(foodLogs.date)),

      db
        .select()
        .from(waterLogs)
        .where(eq(waterLogs.userId, user.id))
        .orderBy(desc(waterLogs.date)),

      db
        .select()
        .from(stepsLogs)
        .where(eq(stepsLogs.userId, user.id))
        .orderBy(desc(stepsLogs.date)),
    ]);

  const activities: Activity[] = userWorkouts.map((w) => ({
    id: w.id,
    type: w.activitySlug as ActivityType,
    name: w.activityName,
    durationMinutes: w.duration || 0,
    caloriesBurned: w.calories || 0,
    date: w.startedAt?.toISOString() || new Date().toISOString(),
    description: w.description,
    details: (w.details as Record<string, unknown> | null) || null,
  }));

  const weights: WeightEntry[] = userWeights.map((w) => ({
    id: w.id,
    weight: (w.weight || 0) / 1000,
    weightGrams: w.weight || 0,
    date: w.date.toISOString(),
  }));

  const food: FoodLogEntry[] = userFood.map((f) => ({
    id: f.id,
    mealName: f.mealName,
    totalCalories: f.totalCalories,
    totalProtein: f.totalProtein ?? 0,
    totalCarbs: f.totalCarbs ?? 0,
    totalFat: f.totalFat ?? 0,
    date: f.date.toISOString(),
    items: (f.content as FoodItemData[]) || [],
  }));

  const water: WaterLogEntry[] = userWater.map((w) => ({
    id: w.id,
    amount: w.amount,
    date: w.date.toISOString(),
  }));

  const steps: StepsLogEntry[] = userSteps.map((s) => ({
    id: s.id,
    count: s.count,
    date: s.date.toISOString(),
  }));

  return (
    <div className="min-h-screen bg-background pb-32">
      <div className="max-w-md mx-auto pt-8 px-6">
        <CalendarView
          initialActivities={activities}
          initialWeights={weights}
          initialFood={food}
          initialWater={water}
          initialSteps={steps}
          timezone={timezone}
          weightDisplayUnit={weightDisplayUnit}
          userAvatar={userAvatar}
          userName={userName}
        />
      </div>
      <BottomNav />
    </div>
  );
}
