"use client";

import React, { useMemo, useState, useSyncExternalStore } from "react";
import {
  AreaChart,
  Area,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  BarChart,
  Bar,
  ReferenceLine,
  CartesianGrid,
  Cell,
} from "recharts";
import { addDaysToDateKey } from "@/lib/utils";
import WeightUnitSelector from "@/components/WeightUnitSelector";
import {
  type WeightDisplayUnit,
  DEFAULT_WEIGHT_DISPLAY_UNIT,
  formatWeightDiff,
  formatWeightWithUnit,
  gramsToKg,
  gramsToLbs,
  kgToLbs,
  setWeightDisplayUnitCookie,
} from "@/lib/weight";

interface WeightPoint {
  id: string;
  dateKey: string;
  weightKg: number;
  weightGrams?: number;
}

interface ActivityPoint {
  id: string;
  dateKey: string;
  durationMinutes: number;
  caloriesBurned: number;
  name: string;
}

interface FoodDayPoint {
  dateKey: string;
  calories: number;
  protein: number;
}

interface WaterDayPoint {
  dateKey: string;
  amount: number;
}

interface StatsChartsProps {
  todayKey: string;
  weights: WeightPoint[];
  activities: ActivityPoint[];
  foodByDay: FoodDayPoint[];
  waterByDay: WaterDayPoint[];
  initialWeightUnit?: WeightDisplayUnit;
  goals: {
    desiredWeightKg: number | null;
    desiredWeightGrams?: number | null;
    kcalGoal: number;
    waterGoal: number;
  };
}

type RangeKey = 7 | 30 | 90;

const subscribeNoop = () => () => {};
const getClientSnapshot = () => true;
const getServerSnapshot = () => false;

function shortLabel(dateKey: string): string {
  const [, m, d] = dateKey.split("-");
  return `${d}/${m}`;
}

export default function StatsCharts({
  todayKey,
  weights,
  activities,
  foodByDay,
  waterByDay,
  initialWeightUnit = DEFAULT_WEIGHT_DISPLAY_UNIT,
  goals,
}: StatsChartsProps) {
  const [range, setRange] = useState<RangeKey>(30);
  const [weightUnit, setWeightUnit] =
    useState<WeightDisplayUnit>(initialWeightUnit);
  const isClient = useSyncExternalStore(
    subscribeNoop,
    getClientSnapshot,
    getServerSnapshot
  );

  const handleWeightUnitChange = (nextUnit: WeightDisplayUnit) => {
    setWeightUnit(nextUnit);
    setWeightDisplayUnitCookie(nextUnit);
  };

  const cutoffKey = useMemo(
    () => addDaysToDateKey(todayKey, -(range - 1)),
    [todayKey, range]
  );

  const sortedWeights = useMemo(
    () =>
      [...weights]
        .filter((w) => w.dateKey >= cutoffKey)
        .sort((a, b) => a.dateKey.localeCompare(b.dateKey)),
    [weights, cutoffKey]
  );

  // Fallback to all weights if selected window has < 2 points
  const displayWeights = useMemo(() => {
    if (sortedWeights.length >= 2) return sortedWeights;
    return [...weights].sort((a, b) => a.dateKey.localeCompare(b.dateKey));
  }, [sortedWeights, weights]);

  const isLbsOnly = weightUnit === "lbs";
  const isBoth = weightUnit === "both";

  const weightChartData = displayWeights.map((w) => {
    const grams = w.weightGrams ?? Math.round(w.weightKg * 1000);
    return {
      date: shortLabel(w.dateKey),
      weightKg: gramsToKg(grams),
      weightLbs: gramsToLbs(grams),
    };
  });

  const weightDomainKg = useMemo<[number, number]>(() => {
    if (displayWeights.length === 0) return [60, 100];
    const vals = displayWeights.map((w) => w.weightKg);
    const min = Math.min(...vals);
    const max = Math.max(...vals);
    return [Math.floor(min - 1.5), Math.ceil(max + 1.5)];
  }, [displayWeights]);

  const weightDomainLbs = useMemo<[number, number]>(() => {
    if (displayWeights.length === 0) return [132, 220];
    const vals = displayWeights.map((w) =>
      gramsToLbs(w.weightGrams ?? Math.round(w.weightKg * 1000))
    );
    const min = Math.min(...vals);
    const max = Math.max(...vals);
    return [Math.floor(min - 3), Math.ceil(max + 3)];
  }, [displayWeights]);

  const primaryWeightKey = isLbsOnly ? "weightLbs" : "weightKg";
  const primaryWeightDomain: [number, number] = isLbsOnly
    ? weightDomainLbs
    : weightDomainKg;

  const desiredWeightGrams =
    goals.desiredWeightGrams ??
    (goals.desiredWeightKg !== null
      ? Math.round(goals.desiredWeightKg * 1000)
      : null);
  const desiredWeightPrimary =
    desiredWeightGrams !== null
      ? isLbsOnly
        ? gramsToLbs(desiredWeightGrams)
        : gramsToKg(desiredWeightGrams)
      : null;

  const weightDeltaGrams =
    displayWeights.length >= 2
      ? (displayWeights[displayWeights.length - 1].weightGrams ??
          Math.round(displayWeights[displayWeights.length - 1].weightKg * 1000)) -
        (displayWeights[0].weightGrams ??
          Math.round(displayWeights[0].weightKg * 1000))
      : null;

  const foodSeries = useMemo(() => {
    const map = new Map(foodByDay.map((f) => [f.dateKey, f]));
    const filtered = foodByDay
      .filter((f) => f.dateKey >= cutoffKey && f.calories > 0)
      .sort((a, b) => a.dateKey.localeCompare(b.dateKey));
    const avgCalories =
      filtered.length > 0
        ? Math.round(
            filtered.reduce((acc, f) => acc + f.calories, 0) / filtered.length
          )
        : 0;
    const avgProtein =
      filtered.length > 0
        ? Math.round(
            filtered.reduce((acc, f) => acc + f.protein, 0) / filtered.length
          )
        : 0;

    const days = range === 90 ? filtered : Array.from({ length: range }, (_, i) => {
      const k = addDaysToDateKey(todayKey, -(range - 1 - i));
      const row = map.get(k);
      return {
        dateKey: k,
        calories: row?.calories || 0,
        protein: row?.protein || 0,
      };
    });

    return {
      chart: days.map((d) => ({
        date: shortLabel(d.dateKey),
        calories: d.calories,
      })),
      avgCalories,
      avgProtein,
      daysLogged: filtered.length,
    };
  }, [foodByDay, cutoffKey, range, todayKey]);

  const waterSeries = useMemo(() => {
    const map = new Map(waterByDay.map((w) => [w.dateKey, w.amount]));
    const filtered = waterByDay
      .filter((w) => w.dateKey >= cutoffKey && w.amount > 0)
      .sort((a, b) => a.dateKey.localeCompare(b.dateKey));
    const avgWater =
      filtered.length > 0
        ? Math.round(
            filtered.reduce((acc, w) => acc + w.amount, 0) / filtered.length
          )
        : 0;

    const days = range === 90 ? filtered : Array.from({ length: range }, (_, i) => {
      const k = addDaysToDateKey(todayKey, -(range - 1 - i));
      return { dateKey: k, amount: map.get(k) || 0 };
    });

    return {
      chart: days.map((d) => ({
        date: shortLabel(d.dateKey),
        amount: d.amount,
      })),
      avgWater,
      daysLogged: filtered.length,
    };
  }, [waterByDay, cutoffKey, range, todayKey]);

  const activityStats = useMemo(() => {
    const inRange = activities.filter((a) => a.dateKey >= cutoffKey);
    const totalMinutes = inRange.reduce((acc, a) => acc + a.durationMinutes, 0);
    const totalCalories = inRange.reduce((acc, a) => acc + a.caloriesBurned, 0);

    const byDay = new Map<string, number>();
    for (const a of inRange) {
      byDay.set(a.dateKey, (byDay.get(a.dateKey) || 0) + a.durationMinutes);
    }

    const chart =
      range === 7
        ? Array.from({ length: 7 }, (_, i) => {
            const k = addDaysToDateKey(todayKey, -(6 - i));
            return { date: shortLabel(k), duration: byDay.get(k) || 0 };
          })
        : Array.from(byDay.entries())
            .sort((a, b) => a[0].localeCompare(b[0]))
            .map(([k, duration]) => ({ date: shortLabel(k), duration }));

    return {
      count: inRange.length,
      totalMinutes,
      totalCalories,
      chart,
    };
  }, [activities, cutoffKey, range, todayKey]);

  const latestWeightEntry =
    weights.length > 0
      ? [...weights].sort((a, b) => b.dateKey.localeCompare(a.dateKey))[0]
      : null;
  const latestWeightGrams = latestWeightEntry
    ? (latestWeightEntry.weightGrams ??
      Math.round(latestWeightEntry.weightKg * 1000))
    : null;

  return (
    <div className="space-y-6">
      {/* Range Selector */}
      <div className="grid grid-cols-3 gap-2 bg-card p-1.5 rounded-2xl border border-border">
        {([7, 30, 90] as RangeKey[]).map((r) => (
          <button
            key={r}
            type="button"
            onClick={() => setRange(r)}
            className={`py-2 rounded-xl text-xs font-black uppercase tracking-wider transition-all ${
              range === r
                ? "bg-primary text-primary-foreground shadow"
                : "text-muted-foreground hover:text-foreground"
            }`}
          >
            {r} dias
          </button>
        ))}
      </div>

      {/* KPI Grid */}
      <div className="grid grid-cols-2 gap-3">
        <div className="bg-emerald-500/10 p-5 rounded-3xl border border-emerald-500/20">
          <p className="text-emerald-400 text-[10px] font-black uppercase tracking-widest">
            Peso Atual
          </p>
          {latestWeightGrams !== null ? (
            weightUnit === "both" ? (
              <div className="mt-1">
                <p className="text-2xl font-black text-foreground leading-tight">
                  {formatWeightWithUnit(latestWeightGrams, "kg", 1)}
                </p>
                <p className="text-xs font-black text-muted-foreground leading-tight">
                  {formatWeightWithUnit(latestWeightGrams, "lbs", 1)}
                </p>
              </div>
            ) : (
              <p className="text-2xl font-black text-foreground mt-1">
                {formatWeightWithUnit(latestWeightGrams, weightUnit, 1)}
              </p>
            )
          ) : (
            <p className="text-2xl font-black text-foreground mt-1">--</p>
          )}
          {weightDeltaGrams !== null && (
            <p className="text-[11px] font-bold text-muted-foreground mt-0.5">
              {formatWeightDiff(weightDeltaGrams, weightUnit, 1)} no período
            </p>
          )}
        </div>

        <div className="bg-red-500/10 p-5 rounded-3xl border border-red-500/20">
          <p className="text-red-400 text-[10px] font-black uppercase tracking-widest">
            Média Calorias
          </p>
          <p className="text-2xl font-black text-foreground mt-1">
            {foodSeries.avgCalories > 0 ? foodSeries.avgCalories : "--"}
          </p>
          <p className="text-[11px] font-bold text-muted-foreground mt-0.5">
            meta {goals.kcalGoal} • P {foodSeries.avgProtein}g
          </p>
        </div>

        <div className="bg-blue-500/10 p-5 rounded-3xl border border-blue-500/20">
          <p className="text-blue-400 text-[10px] font-black uppercase tracking-widest">
            Média Água
          </p>
          <p className="text-2xl font-black text-foreground mt-1">
            {waterSeries.avgWater > 0
              ? `${(waterSeries.avgWater / 1000).toFixed(1)}L`
              : "--"}
          </p>
          <p className="text-[11px] font-bold text-muted-foreground mt-0.5">
            meta {(goals.waterGoal / 1000).toFixed(1)}L/dia
          </p>
        </div>

        <div className="bg-orange-500/10 p-5 rounded-3xl border border-orange-500/20">
          <p className="text-orange-400 text-[10px] font-black uppercase tracking-widest">
            Treinos ({range}d)
          </p>
          <p className="text-2xl font-black text-foreground mt-1">
            {activityStats.count}
          </p>
          <p className="text-[11px] font-bold text-muted-foreground mt-0.5">
            {activityStats.totalMinutes} min • {activityStats.totalCalories} kcal
          </p>
        </div>
      </div>

      {/* Weight Chart */}
      <div className="bg-card p-6 rounded-[2rem] shadow-sm border border-border">
        <div className="flex items-center justify-between gap-2 mb-3">
          <h3 className="font-black text-foreground uppercase tracking-widest text-xs">
            Tendência de Peso
          </h3>
          <WeightUnitSelector
            compact
            value={weightUnit}
            onChange={handleWeightUnitChange}
          />
        </div>
        {sortedWeights.length < 2 && displayWeights.length >= 2 && (
          <p className="text-[10px] font-bold text-muted-foreground mb-2">
            Histórico completo
          </p>
        )}
        <div className="flex items-center justify-between text-[10px] font-black uppercase tracking-wider text-muted-foreground px-1 mb-1">
          <span>{isLbsOnly ? "lbs" : "kg"}</span>
          <span>{isBoth ? "lbs" : ""}</span>
        </div>
        <div className="h-56 w-full outline-none focus:outline-none [&_*]:outline-none">
          {!isClient ? (
            <div className="h-full w-full rounded-2xl bg-muted/20 animate-pulse" />
          ) : weightChartData.length > 1 ? (
            <ResponsiveContainer width="100%" height="100%" minWidth={0}>
              <AreaChart
                data={weightChartData}
                margin={{
                  top: 10,
                  right: isBoth ? -12 : 8,
                  left: -20,
                  bottom: 0,
                }}
                style={{ outline: "none" }}
              >
                <CartesianGrid
                  strokeDasharray="3 3"
                  stroke="#3f3f46"
                  opacity={0.35}
                />
                <defs>
                  <linearGradient id="statsWeightGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#22c55e" stopOpacity={0.25} />
                    <stop offset="95%" stopColor="#22c55e" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <XAxis
                  dataKey="date"
                  axisLine={false}
                  tickLine={false}
                  tick={{ fontSize: 10, fill: "#a1a1aa", fontWeight: "bold" }}
                />
                <YAxis
                  yAxisId="primary"
                  domain={primaryWeightDomain}
                  axisLine={false}
                  tickLine={false}
                  tick={{ fontSize: 10, fill: "#a1a1aa", fontWeight: "bold" }}
                />
                {isBoth && (
                  <YAxis
                    yAxisId="lbs"
                    orientation="right"
                    domain={[
                      kgToLbs(weightDomainKg[0]),
                      kgToLbs(weightDomainKg[1]),
                    ]}
                    axisLine={false}
                    tickLine={false}
                    tick={{ fontSize: 10, fill: "#a1a1aa", fontWeight: "bold" }}
                    allowDecimals={false}
                    tickFormatter={(v) => String(Math.round(Number(v)))}
                  />
                )}
                <Tooltip
                  contentStyle={{
                    borderRadius: "16px",
                    border: "1px solid #3f3f46",
                    backgroundColor: "#18181b",
                    fontWeight: "bold",
                  }}
                  itemStyle={{ color: "#22c55e", fontWeight: "bold" }}
                  labelStyle={{ color: "#fafafa" }}
                  formatter={(value) => {
                    const num = Number(value);
                    if (weightUnit === "lbs") {
                      return [`${num.toFixed(1)} lbs`, "Peso"];
                    }
                    if (weightUnit === "kg") {
                      return [`${num.toFixed(2)} kg`, "Peso"];
                    }
                    return [
                      `${num.toFixed(2)} kg • ${kgToLbs(num).toFixed(1)} lbs`,
                      "Peso",
                    ];
                  }}
                />
                {isBoth && (
                  <Area
                    yAxisId="lbs"
                    type="monotone"
                    dataKey="weightLbs"
                    stroke="none"
                    fill="none"
                    dot={false}
                    activeDot={false}
                    tooltipType="none"
                    isAnimationActive={false}
                  />
                )}
                {desiredWeightPrimary !== null &&
                  desiredWeightPrimary >= primaryWeightDomain[0] &&
                  desiredWeightPrimary <= primaryWeightDomain[1] && (
                    <ReferenceLine
                      yAxisId="primary"
                      y={desiredWeightPrimary}
                      stroke="#eab308"
                      strokeDasharray="4 4"
                    />
                  )}
                <Area
                  yAxisId="primary"
                  type="monotone"
                  dataKey={primaryWeightKey}
                  stroke="#22c55e"
                  strokeWidth={3}
                  fillOpacity={1}
                  fill="url(#statsWeightGrad)"
                  isAnimationActive={false}
                />
              </AreaChart>
            </ResponsiveContainer>
          ) : (
            <div className="flex items-center justify-center h-full text-muted-foreground font-bold text-sm">
              Registre pelo menos 2 pesos para ver a tendência.
            </div>
          )}
        </div>
      </div>

      {/* Calories Chart */}
      <div className="bg-card p-6 rounded-[2rem] shadow-sm border border-border">
        <div className="flex items-center justify-between mb-4">
          <h3 className="font-black text-foreground uppercase tracking-widest text-xs">
            Calorias Consumidas
          </h3>
          <span className="text-[10px] font-bold text-muted-foreground">
            {foodSeries.daysLogged} dias com registro
          </span>
        </div>
        <div className="h-52 w-full outline-none focus:outline-none [&_*]:outline-none">
          {!isClient ? (
            <div className="h-full w-full rounded-2xl bg-muted/20 animate-pulse" />
          ) : foodSeries.chart.some((d) => d.calories > 0) ? (
            <ResponsiveContainer width="100%" height="100%" minWidth={0}>
              <BarChart
                data={foodSeries.chart}
                margin={{ top: 8, right: 8, left: -20, bottom: 0 }}
                style={{ outline: "none" }}
              >
                <XAxis
                  dataKey="date"
                  axisLine={false}
                  tickLine={false}
                  tick={{ fontSize: 9, fill: "#a1a1aa", fontWeight: "bold" }}
                />
                <YAxis
                  axisLine={false}
                  tickLine={false}
                  tick={{ fontSize: 10, fill: "#a1a1aa", fontWeight: "bold" }}
                />
                <Tooltip
                  cursor={{ fill: "#27272a" }}
                  contentStyle={{
                    borderRadius: "16px",
                    border: "1px solid #3f3f46",
                    backgroundColor: "#18181b",
                    fontWeight: "bold",
                  }}
                  labelStyle={{ color: "#fafafa" }}
                  formatter={(value) => [`${Number(value)} kcal`, "Consumido"]}
                />
                <ReferenceLine
                  y={goals.kcalGoal}
                  stroke="#a1a1aa"
                  strokeDasharray="4 4"
                />
                <Bar
                  dataKey="calories"
                  radius={[6, 6, 0, 0]}
                  isAnimationActive={false}
                >
                  {foodSeries.chart.map((entry, idx) => (
                    <Cell
                      key={`kcal-${idx}`}
                      fill={
                        entry.calories > goals.kcalGoal ? "#ef4444" : "#22c55e"
                      }
                    />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          ) : (
            <div className="flex items-center justify-center h-full text-muted-foreground font-bold text-sm text-center">
              Nenhuma refeição registrada nos últimos {range} dias.
            </div>
          )}
        </div>
      </div>

      {/* Water Chart */}
      <div className="bg-card p-6 rounded-[2rem] shadow-sm border border-border">
        <div className="flex items-center justify-between mb-4">
          <h3 className="font-black text-foreground uppercase tracking-widest text-xs">
            Hidratação Diária
          </h3>
          <span className="text-[10px] font-bold text-muted-foreground">
            {waterSeries.daysLogged} dias com registro
          </span>
        </div>
        <div className="h-52 w-full outline-none focus:outline-none [&_*]:outline-none">
          {!isClient ? (
            <div className="h-full w-full rounded-2xl bg-muted/20 animate-pulse" />
          ) : waterSeries.chart.some((d) => d.amount > 0) ? (
            <ResponsiveContainer width="100%" height="100%" minWidth={0}>
              <BarChart
                data={waterSeries.chart}
                margin={{ top: 8, right: 8, left: -16, bottom: 0 }}
                style={{ outline: "none" }}
              >
                <XAxis
                  dataKey="date"
                  axisLine={false}
                  tickLine={false}
                  tick={{ fontSize: 9, fill: "#a1a1aa", fontWeight: "bold" }}
                />
                <YAxis
                  axisLine={false}
                  tickLine={false}
                  tick={{ fontSize: 10, fill: "#a1a1aa", fontWeight: "bold" }}
                />
                <Tooltip
                  cursor={{ fill: "#27272a" }}
                  contentStyle={{
                    borderRadius: "16px",
                    border: "1px solid #3f3f46",
                    backgroundColor: "#18181b",
                    fontWeight: "bold",
                  }}
                  labelStyle={{ color: "#fafafa" }}
                  formatter={(value) => [`${Number(value)} ml`, "Água"]}
                />
                <ReferenceLine
                  y={goals.waterGoal}
                  stroke="#3b82f6"
                  strokeDasharray="4 4"
                />
                <Bar
                  dataKey="amount"
                  fill="#3b82f6"
                  radius={[6, 6, 0, 0]}
                  isAnimationActive={false}
                />
              </BarChart>
            </ResponsiveContainer>
          ) : (
            <div className="flex items-center justify-center h-full text-muted-foreground font-bold text-sm text-center">
              Nenhum registro de água nos últimos {range} dias.
            </div>
          )}
        </div>
      </div>

      {/* Activity Chart */}
      <div className="bg-card p-6 rounded-[2rem] shadow-sm border border-border">
        <h3 className="font-black text-foreground mb-4 uppercase tracking-widest text-xs">
          Atividade (Últimos {range} dias)
        </h3>
        <div className="h-48 w-full outline-none focus:outline-none [&_*]:outline-none">
          {!isClient ? (
            <div className="h-full w-full rounded-2xl bg-muted/20 animate-pulse" />
          ) : activityStats.chart.some((d) => d.duration > 0) ? (
            <ResponsiveContainer width="100%" height="100%" minWidth={0}>
              <BarChart
                data={activityStats.chart}
                margin={{ top: 8, right: 8, left: -24, bottom: 0 }}
                style={{ outline: "none" }}
              >
                <XAxis
                  dataKey="date"
                  axisLine={false}
                  tickLine={false}
                  tick={{ fontSize: 10, fill: "#a1a1aa", fontWeight: "bold" }}
                />
                <YAxis
                  axisLine={false}
                  tickLine={false}
                  tick={{ fontSize: 10, fill: "#a1a1aa", fontWeight: "bold" }}
                />
                <Tooltip
                  cursor={{ fill: "#27272a" }}
                  contentStyle={{
                    borderRadius: "16px",
                    border: "1px solid #3f3f46",
                    backgroundColor: "#18181b",
                    fontWeight: "bold",
                  }}
                  formatter={(value) => [`${Number(value)} min`, "Duração"]}
                  labelStyle={{ color: "#fafafa" }}
                />
                <Bar
                  dataKey="duration"
                  fill="#f97316"
                  radius={[8, 8, 0, 0]}
                  barSize={24}
                  isAnimationActive={false}
                />
              </BarChart>
            </ResponsiveContainer>
          ) : (
            <div className="flex items-center justify-center h-full text-muted-foreground font-bold text-sm text-center">
              Nenhum treino nos últimos {range} dias.
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
