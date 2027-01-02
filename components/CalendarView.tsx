"use client";

import React, { useState } from "react";
import {
  Activity,
  WeightEntry,
  FoodLogEntry,
  WaterLogEntry,
  StepsLogEntry,
} from "@/lib/types";
import {
  format,
  startOfMonth,
  endOfMonth,
  eachDayOfInterval,
  isSameMonth,
  addMonths,
  subMonths,
  startOfWeek,
  endOfWeek,
} from "date-fns";
import { ptBR } from "date-fns/locale";
import {
  ChevronLeft,
  ChevronRight,
  Scale,
  Droplets,
  Footprints,
  Utensils,
} from "lucide-react";
import ActivityCard from "@/components/ActivityCard";
import { UserAvatar } from "@/components/UserAvatar";
import { DEFAULT_TIMEZONE, formatDateKey } from "@/lib/utils";
import {
  type WeightDisplayUnit,
  DEFAULT_WEIGHT_DISPLAY_UNIT,
  formatWeightValue,
  formatWeightWithUnit,
} from "@/lib/weight";

interface CalendarViewProps {
  initialActivities: Activity[];
  initialWeights: WeightEntry[];
  initialFood: FoodLogEntry[];
  initialWater: WaterLogEntry[];
  initialSteps: StepsLogEntry[];
  timezone?: string;
  weightDisplayUnit?: WeightDisplayUnit;
  userAvatar?: string | null;
  userName?: string;
}

export default function CalendarView({
  initialActivities,
  initialWeights,
  initialFood,
  initialWater,
  initialSteps,
  timezone = DEFAULT_TIMEZONE,
  weightDisplayUnit = DEFAULT_WEIGHT_DISPLAY_UNIT,
  userAvatar,
  userName,
}: CalendarViewProps) {
  const [currentDate, setCurrentDate] = useState(new Date());
  const [selectedDate, setSelectedDate] = useState(new Date());

  const monthStart = startOfMonth(currentDate);
  const monthEnd = endOfMonth(currentDate);
  const calendarStart = startOfWeek(monthStart, { weekStartsOn: 0 });
  const calendarEnd = endOfWeek(monthEnd, { weekStartsOn: 0 });
  const days = eachDayOfInterval({ start: calendarStart, end: calendarEnd });

  const todayKey = formatDateKey(new Date(), timezone);
  const selectedKey = formatDateKey(selectedDate, timezone);

  const selectedActivities = initialActivities.filter(
    (a) => formatDateKey(a.date, timezone) === selectedKey
  );
  const selectedWeight = initialWeights.find(
    (w) => formatDateKey(w.date, timezone) === selectedKey
  );
  const selectedFood = initialFood.filter(
    (f) => formatDateKey(f.date, timezone) === selectedKey
  );
  const selectedWater = initialWater.filter(
    (w) => formatDateKey(w.date, timezone) === selectedKey
  );
  const selectedSteps = initialSteps.filter(
    (s) => formatDateKey(s.date, timezone) === selectedKey
  );

  const totalWaterSelected = selectedWater.reduce(
    (acc, curr) => acc + curr.amount,
    0
  );
  const totalStepsSelected =
    selectedSteps.length > 0 ? selectedSteps[0].count : 0;
  const totalCaloriesSelected = selectedFood.reduce(
    (acc, curr) => acc + curr.totalCalories,
    0
  );
  const totalProteinSelected = selectedFood.reduce(
    (acc, curr) => acc + (curr.totalProtein || 0),
    0
  );
  const totalCarbsSelected = selectedFood.reduce(
    (acc, curr) => acc + (curr.totalCarbs || 0),
    0
  );
  const totalFatSelected = selectedFood.reduce(
    (acc, curr) => acc + (curr.totalFat || 0),
    0
  );

  const hasAnyData =
    selectedActivities.length > 0 ||
    selectedFood.length > 0 ||
    Boolean(selectedWeight) ||
    totalWaterSelected > 0 ||
    totalStepsSelected > 0;

  return (
    <div className="space-y-6">
      <header className="flex items-center justify-between gap-2">
        <h1 className="text-3xl font-black text-foreground tracking-tight">
          Histórico
        </h1>
        <UserAvatar userAvatar={userAvatar} userName={userName} />
      </header>

      <div className="flex items-center justify-between bg-card p-1.5 rounded-2xl shadow-sm border border-border">
        <button
          type="button"
          aria-label="Mês anterior"
          onClick={() => setCurrentDate(subMonths(currentDate, 1))}
          className="p-2 hover:bg-muted rounded-xl transition-colors text-muted-foreground hover:text-foreground"
        >
          <ChevronLeft size={20} />
        </button>
        <span className="text-xs font-black uppercase tracking-widest text-foreground">
          {format(currentDate, "MMMM yyyy", { locale: ptBR })}
        </span>
        <button
          type="button"
          aria-label="Próximo mês"
          onClick={() => setCurrentDate(addMonths(currentDate, 1))}
          className="p-2 hover:bg-muted rounded-xl transition-colors text-muted-foreground hover:text-foreground"
        >
          <ChevronRight size={20} />
        </button>
      </div>

      <div className="bg-card rounded-[2.5rem] p-5 shadow-sm border border-border">
        <div className="grid grid-cols-7 mb-3">
          {["D", "S", "T", "Q", "Q", "S", "S"].map((day, i) => (
            <div
              key={`${day}-${i}`}
              className="text-center text-[10px] font-black text-muted-foreground/50 py-1.5"
            >
              {day}
            </div>
          ))}
        </div>
        <div className="grid grid-cols-7 gap-1.5">
          {days.map((day) => {
            const dayKey = formatDateKey(day, timezone);
            const hasActivity = initialActivities.some(
              (a) => formatDateKey(a.date, timezone) === dayKey
            );
            const hasWeight = initialWeights.some(
              (w) => formatDateKey(w.date, timezone) === dayKey
            );
            const hasFood = initialFood.some(
              (f) => formatDateKey(f.date, timezone) === dayKey
            );
            const hasWater = initialWater.some(
              (w) => formatDateKey(w.date, timezone) === dayKey
            );
            const hasSteps = initialSteps.some(
              (s) => formatDateKey(s.date, timezone) === dayKey
            );

            const isSelected = dayKey === selectedKey;
            const isToday = dayKey === todayKey;
            const isCurrentMonth = isSameMonth(day, currentDate);

            return (
              <button
                key={dayKey}
                type="button"
                onClick={() => setSelectedDate(day)}
                className={`aspect-square rounded-2xl flex flex-col items-center justify-center relative transition-all active:scale-90 ${
                  isSelected
                    ? "bg-primary text-primary-foreground shadow-xl shadow-primary/20"
                    : "hover:bg-muted text-foreground"
                } ${!isCurrentMonth ? "opacity-20" : ""} ${
                  isToday && !isSelected
                    ? "border-2 border-primary/40 bg-primary/10"
                    : ""
                }`}
              >
                <span className="text-sm font-black">{format(day, "d")}</span>
                <div className="flex space-x-0.5 mt-1 h-1.5">
                  {hasActivity && (
                    <div
                      className={`w-1 h-1 rounded-full ${
                        isSelected ? "bg-primary-foreground" : "bg-orange-500"
                      }`}
                    />
                  )}
                  {hasWeight && (
                    <div
                      className={`w-1 h-1 rounded-full ${
                        isSelected ? "bg-primary-foreground/80" : "bg-emerald-500"
                      }`}
                    />
                  )}
                  {hasFood && (
                    <div
                      className={`w-1 h-1 rounded-full ${
                        isSelected ? "bg-primary-foreground/60" : "bg-red-500"
                      }`}
                    />
                  )}
                  {hasWater && (
                    <div
                      className={`w-1 h-1 rounded-full ${
                        isSelected ? "bg-primary-foreground/50" : "bg-blue-400"
                      }`}
                    />
                  )}
                  {hasSteps && (
                    <div
                      className={`w-1 h-1 rounded-full ${
                        isSelected ? "bg-primary-foreground/40" : "bg-purple-500"
                      }`}
                    />
                  )}
                </div>
              </button>
            );
          })}
        </div>

        <div className="flex flex-wrap justify-center gap-x-3 gap-y-1 mt-4 pt-3 border-t border-border/50 text-[9px] font-bold uppercase tracking-wider text-muted-foreground">
          <span className="flex items-center gap-1">
            <i className="w-1.5 h-1.5 rounded-full bg-orange-500 inline-block" /> Treino
          </span>
          <span className="flex items-center gap-1">
            <i className="w-1.5 h-1.5 rounded-full bg-emerald-500 inline-block" /> Peso
          </span>
          <span className="flex items-center gap-1">
            <i className="w-1.5 h-1.5 rounded-full bg-red-500 inline-block" /> Comida
          </span>
          <span className="flex items-center gap-1">
            <i className="w-1.5 h-1.5 rounded-full bg-blue-400 inline-block" /> Água
          </span>
          <span className="flex items-center gap-1">
            <i className="w-1.5 h-1.5 rounded-full bg-purple-500 inline-block" /> Passos
          </span>
        </div>
      </div>

      <div className="space-y-4">
        <h3 className="font-black text-muted-foreground text-xs uppercase tracking-[0.2em] ml-1">
          {format(selectedDate, "EEEE, d 'de' MMMM", { locale: ptBR })}
        </h3>

        {(selectedFood.length > 0 ||
          totalWaterSelected > 0 ||
          totalStepsSelected > 0) && (
          <div className="bg-card p-6 rounded-[2rem] border border-border shadow-sm space-y-5">
            <div className="grid grid-cols-2 gap-4">
              {totalCaloriesSelected > 0 && (
                <div className="space-y-1">
                  <div className="flex items-center gap-2 text-red-500">
                    <Utensils size={14} />
                    <span className="text-[10px] font-black uppercase tracking-wider">
                      Calorias
                    </span>
                  </div>
                  <div className="flex items-baseline gap-1">
                    <span className="text-2xl font-black text-foreground">
                      {totalCaloriesSelected}
                    </span>
                    <span className="text-[10px] font-bold text-muted-foreground">
                      kcal
                    </span>
                  </div>
                  <div className="flex gap-3 pt-1">
                    <span className="text-[10px] font-bold text-muted-foreground">
                      P {totalProteinSelected}g
                    </span>
                    <span className="text-[10px] font-bold text-muted-foreground">
                      C {totalCarbsSelected}g
                    </span>
                    <span className="text-[10px] font-bold text-muted-foreground">
                      G {totalFatSelected}g
                    </span>
                  </div>
                </div>
              )}

              {totalWaterSelected > 0 && (
                <div className="space-y-1">
                  <div className="flex items-center gap-2 text-blue-500">
                    <Droplets size={14} />
                    <span className="text-[10px] font-black uppercase tracking-wider">
                      Água
                    </span>
                  </div>
                  <div className="flex items-baseline gap-1">
                    <span className="text-2xl font-black text-foreground">
                      {(totalWaterSelected / 1000).toFixed(1)}
                    </span>
                    <span className="text-[10px] font-bold text-muted-foreground">
                      L
                    </span>
                  </div>
                </div>
              )}

              {totalStepsSelected > 0 && (
                <div className="space-y-1 col-span-2 pt-2 border-t border-border/50">
                  <div className="flex items-center gap-2 text-purple-500">
                    <Footprints size={14} />
                    <span className="text-[10px] font-black uppercase tracking-wider">
                      Passos
                    </span>
                  </div>
                  <div className="flex items-baseline gap-1">
                    <span className="text-2xl font-black text-foreground">
                      {totalStepsSelected.toLocaleString("pt-BR")}
                    </span>
                    <span className="text-[10px] font-bold text-muted-foreground">
                      passos
                    </span>
                  </div>
                </div>
              )}
            </div>
          </div>
        )}

        {selectedWeight && (() => {
          const grams =
            selectedWeight.weightGrams ??
            Math.round(selectedWeight.weight * 1000);
          return (
            <div className="bg-card p-6 rounded-3xl flex justify-between items-center border border-border shadow-sm">
              <div className="flex items-center gap-3">
                <div className="p-2 bg-emerald-500/10 rounded-xl text-emerald-500">
                  <Scale size={20} />
                </div>
                <span className="font-bold text-foreground">Peso Corporal</span>
              </div>
              {weightDisplayUnit === "both" ? (
                <div className="text-right leading-tight">
                  <div className="font-black text-2xl text-foreground">
                    {formatWeightValue(grams, "kg", 2, true)}{" "}
                    <span className="text-sm text-muted-foreground">kg</span>
                  </div>
                  <div className="text-xs font-black text-muted-foreground">
                    {formatWeightWithUnit(grams, "lbs", 1, true)}
                  </div>
                </div>
              ) : (
                <span className="font-black text-2xl text-foreground">
                  {formatWeightValue(
                    grams,
                    weightDisplayUnit,
                    weightDisplayUnit === "kg" ? 2 : 1,
                    true
                  )}{" "}
                  <span className="text-sm text-muted-foreground">
                    {weightDisplayUnit}
                  </span>
                </span>
              )}
            </div>
          );
        })()}

        <div className="space-y-3">
          {selectedActivities.map((a) => (
            <ActivityCard
              key={a.id}
              activity={a}
              timezone={timezone}
              allowDelete
            />
          ))}

          {selectedFood.map((f) => (
            <div
              key={f.id}
              className="bg-card border border-border rounded-3xl overflow-hidden shadow-sm"
            >
              <div className="p-5 border-b border-border bg-muted/30 flex justify-between items-center gap-4">
                <div className="flex items-center gap-3 min-w-0">
                  <div className="bg-red-500 p-2 rounded-xl text-white shrink-0">
                    <Utensils size={16} />
                  </div>
                  <div className="min-w-0">
                    <h3 className="font-black text-foreground text-sm truncate">
                      {f.mealName}
                    </h3>
                    <p className="text-[9px] text-muted-foreground font-bold uppercase tracking-wider">
                      P: {f.totalProtein || 0}g • C: {f.totalCarbs || 0}g • G:{" "}
                      {f.totalFat || 0}g
                    </p>
                  </div>
                </div>
                <div className="text-right whitespace-nowrap">
                  <span className="font-black text-foreground text-sm">
                    {f.totalCalories}
                  </span>
                  <span className="text-[10px] font-bold text-muted-foreground ml-1">
                    kcal
                  </span>
                </div>
              </div>

              <div className="p-5 space-y-2.5">
                {f.items.map((item, idx) => (
                  <div key={idx} className="flex justify-between items-start">
                    <div className="flex-1 min-w-0">
                      <p className="font-bold text-foreground text-xs truncate">
                        {item.name}
                      </p>
                      <p className="text-[10px] text-muted-foreground font-medium uppercase tracking-wider">
                        {item.quantity} • {item.calories} kcal
                      </p>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>

        {!hasAnyData && (
          <div className="text-center py-14 bg-card rounded-[2.5rem] border-2 border-dashed border-border">
            <p className="text-muted-foreground/70 font-bold italic uppercase tracking-tighter">
              {selectedKey === todayKey
                ? "Nenhum registro hoje"
                : "Nenhum registro neste dia"}
            </p>
          </div>
        )}
      </div>
    </div>
  );
}
