import React from "react";
import { ArrowLeft, Flame, Zap, Wheat, Droplet, Plus } from "lucide-react";
import Link from "next/link";
import { getFoodLogs, getWeeklyFoodStats } from "@/app/actions/food";
import FoodWeekStats from "@/components/FoodWeekStats";
import { FoodLogList } from "@/components/FoodLogList";
import { createClient } from "@/lib/supabase/server";
import { redirect } from "next/navigation";
import type { FoodItemData } from "@/lib/types";

export default async function FoodBreakdownPage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return redirect("/");
  }

  const [logs, weekStats] = await Promise.all([
    getFoodLogs(),
    getWeeklyFoodStats(),
  ]);

  const totals = logs.reduce(
    (acc, log) => ({
      calories: acc.calories + log.totalCalories,
      protein: acc.protein + (log.totalProtein || 0),
      carbs: acc.carbs + (log.totalCarbs || 0),
      fat: acc.fat + (log.totalFat || 0),
    }),
    { calories: 0, protein: 0, carbs: 0, fat: 0 }
  );

  const normalizedLogs = logs.map((l) => ({
    id: l.id,
    mealName: l.mealName,
    totalCalories: l.totalCalories,
    totalProtein: l.totalProtein,
    totalCarbs: l.totalCarbs,
    totalFat: l.totalFat,
    content: (l.content as FoodItemData[]) || [],
  }));

  return (
    <div className="min-h-screen bg-background flex flex-col pb-16">
      <div className="px-6 py-6 flex items-center justify-between">
        <Link
          href="/dashboard"
          aria-label="Voltar"
          className="p-2 -ml-2 text-foreground bg-muted rounded-xl hover:bg-muted/80 transition-colors"
        >
          <ArrowLeft size={24} />
        </Link>
        <h1 className="text-xl font-black text-foreground tracking-tight">
          Consumo de Hoje
        </h1>
        <Link
          href="/log/food"
          aria-label="Registrar refeição"
          className="p-2 -mr-2 text-red-500 bg-red-500/10 rounded-xl hover:bg-red-500/20 transition-colors"
        >
          <Plus size={24} />
        </Link>
      </div>

      <div className="px-6 space-y-6">
        <div className="bg-card border border-border rounded-[2.5rem] p-7 shadow-sm">
          <div className="flex items-center justify-between mb-6">
            <div className="space-y-1">
              <span className="text-[10px] font-black uppercase tracking-widest text-muted-foreground">
                Total do Dia
              </span>
              <div className="flex items-end gap-1">
                <span className="text-5xl font-black text-foreground">
                  {totals.calories}
                </span>
                <span className="text-sm font-bold text-muted-foreground mb-2">
                  kcal
                </span>
              </div>
            </div>
            <div className="bg-red-500/10 p-4 rounded-3xl text-red-500">
              <Flame size={30} strokeWidth={2.5} />
            </div>
          </div>

          <div className="grid grid-cols-3 gap-3">
            <div className="bg-muted/50 p-4 rounded-2xl flex flex-col items-center text-center">
              <Zap size={16} className="text-orange-500 mb-2" />
              <span className="text-sm font-black text-foreground">
                {totals.protein}g
              </span>
              <span className="text-[10px] font-bold text-muted-foreground uppercase tracking-wider">
                Proteína
              </span>
            </div>
            <div className="bg-muted/50 p-4 rounded-2xl flex flex-col items-center text-center">
              <Wheat size={16} className="text-amber-500 mb-2" />
              <span className="text-sm font-black text-foreground">
                {totals.carbs}g
              </span>
              <span className="text-[10px] font-bold text-muted-foreground uppercase tracking-wider">
                Carbos
              </span>
            </div>
            <div className="bg-muted/50 p-4 rounded-2xl flex flex-col items-center text-center">
              <Droplet size={16} className="text-yellow-600 mb-2" />
              <span className="text-sm font-black text-foreground">
                {totals.fat}g
              </span>
              <span className="text-[10px] font-bold text-muted-foreground uppercase tracking-wider">
                Gordura
              </span>
            </div>
          </div>
        </div>

        <FoodWeekStats stats={weekStats} />

        <div className="space-y-4">
          <h2 className="text-lg font-black text-foreground px-2">Refeições</h2>
          <FoodLogList logs={normalizedLogs} />
        </div>
      </div>
    </div>
  );
}
