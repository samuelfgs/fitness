import React from "react";
import { Activity, ActivityType } from "@/lib/types";
import ActivityCard from "@/components/ActivityCard";
import BottomNav from "@/components/BottomNav";
import { UserAvatar } from "@/components/UserAvatar";
import { QuickWaterButtons } from "@/components/QuickWaterButtons";
import {
  TrendingUp,
  ArrowRight,
  Activity as ActivityIcon,
  Droplets,
  Footprints,
  Utensils,
  Image as ImageIcon,
} from "lucide-react";
import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { db } from "@/lib/db";
import {
  weightMeasurements,
  workouts,
  activities,
  waterLogs,
  stepsLogs,
  foodLogs,
  profiles,
  progressPhotos,
} from "@/lib/db/schema";
import { desc, eq, and, gte, lte, asc } from "drizzle-orm";
import { redirect } from "next/navigation";
import { cookies } from "next/headers";
import {
  formatDateBR,
  getTodayRange,
  getValidTimezone,
} from "@/lib/utils";
import { differenceInDays } from "date-fns";

const STEPS_GOAL = 10000;

export default async function DashboardPage() {
  const supabase = await createClient();
  const cookieStore = await cookies();
  const timezone = getValidTimezone(cookieStore.get("user-timezone")?.value);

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
    throw new Error("Service unavailable. Please try again later.");
  }

  const { start: todayStart, end: todayEnd } = getTodayRange(timezone);

  const [
    latestWeights,
    todaysWorkouts,
    todaysWaterLogs,
    todaysStepsLogs,
    todaysFoodLogs,
    userProfile,
    latestProgressPhoto,
  ] = await Promise.all([
    db
      .select()
      .from(weightMeasurements)
      .where(eq(weightMeasurements.userId, user.id))
      .orderBy(desc(weightMeasurements.date))
      .limit(2),

    db
      .select({
        id: workouts.id,
        duration: workouts.duration,
        calories: workouts.calories,
        startedAt: workouts.startedAt,
        description: workouts.description,
        details: workouts.details,
        activityName: activities.name,
        activitySlug: activities.slug,
      })
      .from(workouts)
      .innerJoin(activities, eq(workouts.activityId, activities.id))
      .where(
        and(
          eq(workouts.userId, user.id),
          gte(workouts.startedAt, todayStart),
          lte(workouts.startedAt, todayEnd)
        )
      )
      .orderBy(desc(workouts.startedAt)),

    db
      .select()
      .from(waterLogs)
      .where(
        and(
          eq(waterLogs.userId, user.id),
          gte(waterLogs.date, todayStart),
          lte(waterLogs.date, todayEnd)
        )
      ),

    db
      .select()
      .from(stepsLogs)
      .where(
        and(
          eq(stepsLogs.userId, user.id),
          gte(stepsLogs.date, todayStart),
          lte(stepsLogs.date, todayEnd)
        )
      )
      .orderBy(desc(stepsLogs.date)),

    db
      .select()
      .from(foodLogs)
      .where(
        and(
          eq(foodLogs.userId, user.id),
          gte(foodLogs.date, todayStart),
          lte(foodLogs.date, todayEnd)
        )
      ),

    db.select().from(profiles).where(eq(profiles.id, user.id)).limit(1),

    db
      .select()
      .from(progressPhotos)
      .where(eq(progressPhotos.userId, user.id))
      .orderBy(desc(progressPhotos.date))
      .limit(1),
  ]);

  const profile = userProfile.length > 0 ? userProfile[0] : null;

  const lastPhoto = latestProgressPhoto.length > 0 ? latestProgressPhoto[0] : null;
  const daysSinceLastPhoto = lastPhoto
    ? differenceInDays(new Date(), new Date(lastPhoto.date))
    : Infinity;
  const isPhotoDue = !lastPhoto || daysSinceLastPhoto > 14;

  let referenceWeight: number | null = null;
  const latestWeight = latestWeights.length > 0 ? latestWeights[0].weight : null;

  if (profile?.weightReference === "starting") {
    const firstWeight = await db
      .select()
      .from(weightMeasurements)
      .where(eq(weightMeasurements.userId, user.id))
      .orderBy(asc(weightMeasurements.date))
      .limit(1);
    referenceWeight = firstWeight.length > 0 ? firstWeight[0].weight : null;
  } else if (profile?.weightReference === "desired") {
    referenceWeight = profile.desiredWeight;
  } else if (profile?.weightReference === "selected") {
    const selectedWeight = await db
      .select()
      .from(weightMeasurements)
      .where(
        and(
          eq(weightMeasurements.userId, user.id),
          eq(weightMeasurements.isReference, true)
        )
      )
      .limit(1);
    referenceWeight = selectedWeight.length > 0 ? selectedWeight[0].weight : null;
  } else {
    referenceWeight = latestWeights.length > 1 ? latestWeights[1].weight : null;
  }

  const latestWeightKg = latestWeight ? latestWeight / 1000 : null;
  const referenceWeightKg = referenceWeight ? referenceWeight / 1000 : null;
  const weightDiff =
    latestWeightKg && referenceWeightKg ? latestWeightKg - referenceWeightKg : 0;

  // Color diff based on direction toward desiredWeight (if configured)
  const wantsToGain =
    profile?.desiredWeight != null &&
    latestWeight != null &&
    profile.desiredWeight > latestWeight;
  const isDiffGood = wantsToGain ? weightDiff >= 0 : weightDiff <= 0;

  const totalWater = todaysWaterLogs.reduce((acc, log) => acc + log.amount, 0);
  const totalSteps = todaysStepsLogs.length > 0 ? todaysStepsLogs[0].count : 0;
  const totalCalories = todaysFoodLogs.reduce(
    (acc, log) => acc + log.totalCalories,
    0
  );

  let bmi: number | null = null;
  let bmiCategory = { label: "", color: "" };
  if (latestWeightKg && profile?.height) {
    const heightMeters = profile.height / 100;
    bmi = latestWeightKg / (heightMeters * heightMeters);

    if (bmi < 18.5) {
      bmiCategory = { label: "Abaixo", color: "bg-yellow-500/10 text-yellow-500" };
    } else if (bmi < 25) {
      bmiCategory = { label: "Ideal", color: "bg-green-500/10 text-green-500" };
    } else if (bmi < 30) {
      bmiCategory = {
        label: "Sobrepeso",
        color: "bg-yellow-500/10 text-yellow-500",
      };
    } else {
      bmiCategory = { label: "Obeso", color: "bg-red-500/10 text-red-500" };
    }
  }

  const userName = user?.user_metadata?.full_name?.split(" ")[0] || "Atleta";
  const userAvatar = (user?.user_metadata?.avatar_url as string | undefined) || null;

  const mappedActivities: Activity[] = todaysWorkouts.map((w) => ({
    id: w.id,
    type: w.activitySlug as ActivityType,
    name: w.activityName,
    durationMinutes: w.duration || 0,
    caloriesBurned: w.calories || 0,
    date: w.startedAt?.toISOString() || new Date().toISOString(),
    description: w.description,
    details: (w.details as Record<string, unknown> | null) || null,
  }));

  return (
    <div className="min-h-screen bg-background pb-32">
      <div className="max-w-md mx-auto pt-8 px-6 space-y-6">
        <header className="flex justify-between items-center">
          <div>
            <h1 className="text-3xl font-black text-foreground tracking-tight">
              Olá, {userName}
            </h1>
            <p className="text-muted-foreground font-bold text-sm">
              Bora bater suas metas hoje.
            </p>
          </div>
          <UserAvatar userAvatar={userAvatar} userName={userName} />
        </header>

        {isPhotoDue && (
          <Link
            href="/log/progress"
            className="block bg-primary text-primary-foreground p-5 rounded-[2rem] shadow-xl shadow-primary/10 hover:bg-primary/90 transition-all active:scale-95"
          >
            <div className="flex items-center gap-4">
              <div className="p-3 bg-primary-foreground/10 rounded-xl">
                <ImageIcon size={24} className="text-primary-foreground" />
              </div>
              <div>
                <h3 className="text-lg font-black leading-tight">Hora da foto!</h3>
                <p className="text-sm font-bold text-primary-foreground/75 leading-tight mt-0.5">
                  {lastPhoto
                    ? "Já se passaram 2 semanas."
                    : "Registre seu progresso inicial."}
                </p>
              </div>
              <ArrowRight
                size={20}
                className="ml-auto text-primary-foreground/60"
              />
            </div>
          </Link>
        )}

        {/* Stats Summary */}
        <div className="grid grid-cols-2 gap-4">
          <Link
            href="/weight"
            className="bg-card p-5 rounded-[2rem] shadow-sm border border-border active:scale-95 transition-all"
          >
            <div className="flex items-center space-x-2 mb-3 text-muted-foreground">
              <TrendingUp size={18} />
              <span className="text-[10px] font-black uppercase tracking-widest">
                Peso
              </span>
            </div>
            <div className="flex items-end space-x-1">
              <span className="text-4xl font-black text-foreground leading-none">
                {latestWeightKg?.toFixed(1) ?? "--"}
              </span>
              <span className="text-sm font-bold text-muted-foreground mb-1">
                kg
              </span>
            </div>
            <div className="flex flex-wrap gap-1.5 mt-2">
              {latestWeightKg && referenceWeightKg !== null && (
                <div
                  className={`text-[10px] font-black inline-flex items-center px-2 py-1 rounded-lg ${
                    isDiffGood
                      ? "bg-green-500/10 text-green-500"
                      : "bg-red-500/10 text-red-500"
                  }`}
                >
                  {weightDiff > 0 ? "+" : ""}
                  {weightDiff.toFixed(1)} kg
                </div>
              )}
              {bmi && (
                <div
                  className={`text-[10px] font-black inline-flex items-center px-2 py-1 rounded-lg ${bmiCategory.color}`}
                >
                  IMC {bmi.toFixed(1)}
                </div>
              )}
            </div>
          </Link>

          <Link
            href="/food"
            className="bg-card p-5 rounded-[2rem] shadow-sm border border-border active:scale-95 transition-all"
          >
            <div className="flex items-center space-x-2 mb-3 text-muted-foreground">
              <Utensils size={18} className="text-red-500" />
              <span className="text-[10px] font-black uppercase tracking-widest">
                Calorias
              </span>
            </div>
            <div className="flex flex-col">
              <div className="flex items-baseline gap-1">
                <span
                  className={`${
                    totalCalories > 999 ? "text-3xl" : "text-4xl"
                  } font-black text-foreground leading-none transition-all`}
                >
                  {totalCalories}
                </span>
                {!profile?.kcalGoal && (
                  <span className="text-sm font-bold text-muted-foreground">
                    kcal
                  </span>
                )}
              </div>
              {profile?.kcalGoal && (
                <div className="flex items-center gap-1.5 mt-2">
                  <div className="flex-1 h-1.5 bg-muted rounded-full overflow-hidden">
                    <div
                      className={`h-full ${
                        totalCalories > profile.kcalGoal
                          ? "bg-red-500"
                          : "bg-green-500"
                      } rounded-full transition-all duration-500`}
                      style={{
                        width: `${Math.min(
                          100,
                          (totalCalories / profile.kcalGoal) * 100
                        )}%`,
                      }}
                    />
                  </div>
                  <span className="text-[10px] font-black text-muted-foreground whitespace-nowrap">
                    {profile.kcalGoal}
                  </span>
                </div>
              )}
            </div>
            <div className="text-[10px] font-black mt-2 text-muted-foreground uppercase tracking-wider">
              {profile?.kcalGoal ? "Meta diária" : "Consumidas hoje"}
            </div>
          </Link>

          <Link
            href="/log/activity"
            className="bg-card p-5 rounded-[2rem] shadow-sm border border-border active:scale-95 transition-all"
          >
            <div className="flex items-center space-x-2 mb-3 text-muted-foreground">
              <ActivityIcon size={18} className="text-orange-500" />
              <span className="text-[10px] font-black uppercase tracking-widest">
                Ativo
              </span>
            </div>
            <div className="flex items-end space-x-1">
              <span className="text-4xl font-black text-foreground leading-none">
                {mappedActivities.reduce(
                  (acc, curr) => acc + curr.durationMinutes,
                  0
                )}
              </span>
              <span className="text-sm font-bold text-muted-foreground mb-1">
                min
              </span>
            </div>
            <div className="text-[10px] font-black mt-2 text-muted-foreground uppercase tracking-wider">
              Registrar treino
            </div>
          </Link>

          <div className="bg-card p-5 rounded-[2rem] shadow-sm border border-border flex flex-col justify-between">
            <Link href="/water" className="block active:scale-95 transition-all">
              <div className="flex items-center space-x-2 mb-3 text-muted-foreground">
                <Droplets size={18} className="text-blue-500" />
                <span className="text-[10px] font-black uppercase tracking-widest">
                  Água
                </span>
              </div>
              <div className="flex items-baseline gap-1">
                <span className="text-4xl font-black text-foreground leading-none">
                  {(totalWater / 1000).toFixed(1)}
                </span>
                <span className="text-xs font-bold text-muted-foreground">
                  / {((profile?.waterGoal || 2000) / 1000).toFixed(1)}L
                </span>
              </div>
              {profile?.waterGoal && (
                <div className="h-1.5 bg-muted rounded-full overflow-hidden mt-2">
                  <div
                    className="h-full bg-blue-500 rounded-full transition-all duration-500"
                    style={{
                      width: `${Math.min(
                        100,
                        (totalWater / profile.waterGoal) * 100
                      )}%`,
                    }}
                  />
                </div>
              )}
            </Link>
            <QuickWaterButtons presets={[250, 500]} variant="compact" />
          </div>

          <Link
            href="/log/steps"
            className="bg-card p-5 rounded-[2rem] shadow-sm border border-border col-span-2 active:scale-95 transition-all"
          >
            <div className="flex items-center justify-between mb-3">
              <div className="flex items-center space-x-2 text-muted-foreground">
                <Footprints size={18} className="text-purple-500" />
                <span className="text-[10px] font-black uppercase tracking-widest">
                  Passos
                </span>
              </div>
              <span className="text-[10px] font-black text-muted-foreground">
                {Math.min(100, Math.round((totalSteps / STEPS_GOAL) * 100))}%
              </span>
            </div>
            <div className="flex items-end space-x-1">
              <span className="text-4xl font-black text-foreground leading-none">
                {totalSteps.toLocaleString("pt-BR")}
              </span>
              <span className="text-sm font-bold text-muted-foreground mb-1 ml-2">
                de {STEPS_GOAL.toLocaleString("pt-BR")} passos
              </span>
            </div>
            <div className="h-1.5 bg-muted rounded-full overflow-hidden mt-3">
              <div
                className="h-full bg-purple-500 rounded-full transition-all duration-500"
                style={{
                  width: `${Math.min(100, (totalSteps / STEPS_GOAL) * 100)}%`,
                }}
              />
            </div>
          </Link>

          <Link
            href="/progress"
            className="bg-card p-5 rounded-[2rem] shadow-sm border border-border col-span-2 active:scale-95 transition-all"
          >
            <div className="flex items-center justify-between">
              <div className="flex items-center space-x-3">
                <div className="p-2 bg-indigo-500/10 rounded-xl">
                  <ImageIcon size={20} className="text-indigo-400" />
                </div>
                <div>
                  <span className="text-[10px] font-black uppercase tracking-widest text-muted-foreground block">
                    Evolução
                  </span>
                  <span className="text-sm font-black text-foreground">
                    Fotos de Progresso
                  </span>
                </div>
              </div>
              <div className="flex items-center gap-2">
                {lastPhoto && (
                  <span className="text-[10px] font-bold text-muted-foreground">
                    Última: {formatDateBR(lastPhoto.date, timezone)}
                  </span>
                )}
                <ArrowRight size={16} className="text-muted-foreground" />
              </div>
            </div>
          </Link>
        </div>

        {/* Today's Log */}
        <div>
          <div className="flex justify-between items-center mb-5">
            <h2 className="text-xl font-black text-foreground tracking-tight">
              Atividade de Hoje
            </h2>
            <Link
              href="/calendar"
              className="text-primary text-sm font-black flex items-center bg-primary/10 px-3 py-1.5 rounded-xl hover:bg-primary/20 transition-colors"
            >
              Histórico <ArrowRight size={16} className="ml-1" />
            </Link>
          </div>

          {mappedActivities.length === 0 ? (
            <div className="text-center py-12 bg-card rounded-[2rem] border-2 border-dashed border-border">
              <p className="text-muted-foreground font-bold mb-4">
                Nenhuma atividade registrada hoje.
              </p>
              <Link
                href="/log/activity"
                className="text-primary font-black text-sm bg-primary/10 px-6 py-3 rounded-2xl inline-block active:scale-95 transition-all hover:bg-primary/20"
              >
                + Registrar Atividade
              </Link>
            </div>
          ) : (
            <div className="space-y-1">
              {mappedActivities.map((activity) => (
                <ActivityCard
                  key={activity.id}
                  activity={activity}
                  timezone={timezone}
                  allowDelete
                />
              ))}
            </div>
          )}
        </div>
      </div>
      <BottomNav />
    </div>
  );
}
