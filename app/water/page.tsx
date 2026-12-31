import React from "react";
import { ArrowLeft, Plus, Droplets, Target, Settings2 } from "lucide-react";
import Link from "next/link";
import { db } from "@/lib/db";
import { waterLogs, profiles, weightMeasurements } from "@/lib/db/schema";
import { desc, eq } from "drizzle-orm";
import { createClient } from "@/lib/supabase/server";
import { cookies } from "next/headers";
import {
  addDaysToDateKey,
  formatDateBR,
  formatDateKey,
  formatTimeBR,
  getDayRange,
  getTodayRange,
  getValidTimezone,
  localDateTimeToUTC,
} from "@/lib/utils";
import { DeleteWaterLogButton } from "@/components/DeleteWaterLogButton";
import { QuickWaterButtons } from "@/components/QuickWaterButtons";
import WaterStats from "@/components/WaterStats";
import { redirect } from "next/navigation";

export default async function WaterPage() {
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
    throw new Error("Service unavailable");
  }

  const [profile, latestWeightEntry, logs] = await Promise.all([
    db.query.profiles.findFirst({
      where: eq(profiles.id, user.id),
    }),
    db
      .select()
      .from(weightMeasurements)
      .where(eq(weightMeasurements.userId, user.id))
      .orderBy(desc(weightMeasurements.date))
      .limit(1),
    db
      .select()
      .from(waterLogs)
      .where(eq(waterLogs.userId, user.id))
      .orderBy(desc(waterLogs.date)),
  ]);

  const waterGoal = profile?.waterGoal || 2000;
  const latestWeight = latestWeightEntry[0]?.weight ?? 70000;
  const recommendedGoal = Math.round((latestWeight / 1000) * 35);

  const { start, end, dateKey: todayKey } = getTodayRange(timezone);
  const todayTotal = logs
    .filter((log) => {
      const logDate = new Date(log.date);
      return logDate >= start && logDate <= end;
    })
    .reduce((acc, log) => acc + log.amount, 0);

  const dailyStats = [];
  for (let i = 6; i >= 0; i--) {
    const dateKey = addDaysToDateKey(todayKey, -i);
    const { start: dayStart, end: dayEnd } = getDayRange(dateKey, timezone);
    const noonUTC = localDateTimeToUTC(dateKey, "12:00", timezone);

    const dayTotal = logs
      .filter((log) => {
        const logDate = new Date(log.date);
        return logDate >= dayStart && logDate <= dayEnd;
      })
      .reduce((acc, log) => acc + log.amount, 0);

    const dayName = new Intl.DateTimeFormat("pt-BR", {
      weekday: "short",
      timeZone: timezone,
    })
      .format(noonUTC)
      .toUpperCase()
      .replace(".", "");

    dailyStats.push({
      date: dateKey,
      dayName,
      consumed: dayTotal,
      goal: waterGoal,
    });
  }

  const weekTotalConsumed = dailyStats.reduce((acc, day) => acc + day.consumed, 0);
  const weekTotalGoal = waterGoal * 7;

  return (
    <div className="min-h-screen flex flex-col bg-background pb-20">
      <div className="px-6 py-6 border-b border-border flex items-center justify-between">
        <Link
          href="/dashboard"
          aria-label="Voltar"
          className="p-2 -ml-2 text-foreground bg-muted rounded-xl hover:bg-muted/80 transition-colors"
        >
          <ArrowLeft size={24} />
        </Link>
        <h1 className="text-xl font-black text-foreground tracking-tight">
          Hidratação
        </h1>
        <Link
          href="/log/water"
          aria-label="Registrar água"
          className="p-2 -mr-2 text-primary bg-primary/10 rounded-xl hover:bg-primary/20 transition-colors"
        >
          <Plus size={24} />
        </Link>
      </div>

      <div className="flex-1 p-6 space-y-6">
        {/* Today's Summary */}
        <div className="bg-primary/5 border border-primary/20 rounded-[2.5rem] p-7 space-y-5 relative overflow-hidden group">
          <div className="flex items-center justify-between">
            <div className="relative z-10">
              <p className="text-muted-foreground font-black text-[10px] uppercase tracking-widest mb-2">
                Total Hoje
              </p>
              <div className="flex items-baseline gap-1">
                <p className="text-5xl font-black text-primary">
                  {(todayTotal / 1000).toFixed(1)}
                </p>
                <span className="text-xl font-black text-muted-foreground">L</span>
              </div>
              <div className="mt-4 flex items-center gap-2">
                <div className="h-1.5 w-32 bg-primary/10 rounded-full overflow-hidden">
                  <div
                    className="h-full bg-blue-500 transition-all duration-700"
                    style={{
                      width: `${Math.min((todayTotal / waterGoal) * 100, 100)}%`,
                    }}
                  />
                </div>
                <span className="text-[10px] font-black text-muted-foreground uppercase tracking-widest">
                  {Math.round((todayTotal / waterGoal) * 100)}% da meta
                </span>
              </div>
            </div>
            <div className="h-20 w-20 bg-blue-500/10 rounded-[2rem] flex items-center justify-center text-blue-500 transform group-hover:scale-110 transition-transform duration-500">
              <Droplets size={40} fill="currentColor" className="opacity-50" />
            </div>
          </div>

          <QuickWaterButtons presets={[250, 500, 750, 1000]} variant="full" />
        </div>

        {/* Goal Info */}
        <div className="bg-card border border-border rounded-[2rem] p-6">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="p-2 bg-muted rounded-lg">
                <Target size={18} className="text-muted-foreground" />
              </div>
              <div>
                <h3 className="font-black text-sm uppercase tracking-widest">
                  Meta Diária
                </h3>
                <p className="text-lg font-black text-foreground">
                  {waterGoal}
                  <span className="text-xs text-muted-foreground ml-1">ml</span>
                </p>
              </div>
            </div>
            <Link
              href="/profile"
              aria-label="Editar meta no perfil"
              className="p-3 bg-muted text-muted-foreground rounded-xl hover:text-primary transition-colors"
            >
              <Settings2 size={20} />
            </Link>
          </div>
          <div className="mt-4 pt-4 border-t border-border/50">
            <p className="text-xs text-muted-foreground font-medium">
              Sua meta recomendada é de {recommendedGoal}ml baseada no seu peso.
            </p>
          </div>
        </div>

        {/* Stats Chart */}
        <WaterStats
          stats={{ dailyStats, waterGoal, weekTotalConsumed, weekTotalGoal }}
        />

        {/* History */}
        <div className="space-y-4">
          <div className="flex items-center justify-between px-2">
            <h2 className="text-lg font-black text-foreground">Histórico</h2>
            <span className="text-xs font-bold text-muted-foreground">
              {logs.length} registros
            </span>
          </div>

          {logs.length === 0 ? (
            <div className="text-center py-12 bg-card rounded-[2.5rem] border-2 border-dashed border-border">
              <p className="text-muted-foreground font-bold mb-4">
                Nenhum registro encontrado.
              </p>
              <Link
                href="/log/water"
                className="text-primary font-black text-sm bg-primary/10 px-6 py-3 rounded-2xl inline-block active:scale-95 transition-all hover:bg-primary/20"
              >
                + Beber Água
              </Link>
            </div>
          ) : (
            <div className="bg-card rounded-[2rem] border border-border overflow-hidden">
              <div className="divide-y divide-border">
                {logs.map((entry) => {
                  const dateKey = formatDateKey(entry.date, timezone);
                  const dateLabel = formatDateBR(entry.date, timezone, {
                    weekday: "short",
                    day: "2-digit",
                    month: "2-digit",
                  }).replace(".", "");
                  return (
                    <div
                      key={entry.id}
                      className="p-5 flex items-center justify-between hover:bg-muted/30 transition-colors"
                    >
                      <div className="space-y-0.5">
                        <p className="text-sm font-black text-foreground">
                          {formatTimeBR(entry.date, timezone)}
                        </p>
                        <p className="text-[10px] font-bold text-muted-foreground uppercase tracking-widest">
                          {dateKey === todayKey ? "Hoje" : dateLabel}
                        </p>
                      </div>
                      <div className="flex items-center gap-4">
                        <p className="text-lg font-black text-primary">
                          {entry.amount}
                          <span className="text-xs text-muted-foreground ml-1 font-bold">
                            ml
                          </span>
                        </p>
                        <DeleteWaterLogButton id={entry.id} />
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
