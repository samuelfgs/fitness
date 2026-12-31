"use client";

import React, { useSyncExternalStore } from "react";
import {
  BarChart,
  Bar,
  XAxis,
  Tooltip,
  ResponsiveContainer,
  Cell,
  YAxis,
} from "recharts";
import { Flame, TrendingDown, TrendingUp, Target } from "lucide-react";

interface DailyStat {
  date: string;
  dayName: string;
  consumed: number;
  goal: number;
}

interface FoodWeekStatsProps {
  stats: {
    dailyStats: DailyStat[];
    kcalGoal: number;
    weekTotalConsumed: number;
    weekTotalGoal: number;
    weekBalance: number;
    todayStr?: string;
  };
}

interface TooltipPayloadItem {
  payload: DailyStat;
}

interface CustomTooltipProps {
  active?: boolean;
  payload?: TooltipPayloadItem[];
  label?: string;
}

function FoodTooltip({ active, payload, label }: CustomTooltipProps) {
  if (!active || !payload || payload.length === 0) return null;
  const data = payload[0].payload;
  const balance = data.consumed - data.goal;
  return (
    <div className="bg-zinc-900 border border-zinc-800 p-4 rounded-[20px] shadow-2xl">
      <p className="text-zinc-400 text-[10px] font-black uppercase tracking-widest mb-2">
        {label}
      </p>
      <div className="space-y-1">
        <div className="flex items-center justify-between gap-8">
          <span className="text-zinc-500 text-xs font-bold">Consumido</span>
          <span className="text-white text-sm font-black">
            {data.consumed} kcal
          </span>
        </div>
        <div className="flex items-center justify-between gap-8">
          <span className="text-zinc-500 text-xs font-bold">Meta</span>
          <span className="text-zinc-400 text-sm font-black">
            {data.goal} kcal
          </span>
        </div>
        <div className="flex items-center justify-between gap-8 pt-1 border-t border-zinc-800 mt-1">
          <span className="text-zinc-500 text-xs font-bold">Balanço</span>
          <span
            className={`text-sm font-black ${
              balance <= 0 ? "text-green-500" : "text-red-500"
            }`}
          >
            {balance > 0 ? `+${balance}` : balance} kcal
          </span>
        </div>
      </div>
    </div>
  );
}

const subscribeNoop = () => () => {};
const getClientSnapshot = () => true;
const getServerSnapshot = () => false;

export default function FoodWeekStats({ stats }: FoodWeekStatsProps) {
  const isClient = useSyncExternalStore(
    subscribeNoop,
    getClientSnapshot,
    getServerSnapshot
  );
  const { dailyStats, kcalGoal, weekBalance, weekTotalConsumed, todayStr } =
    stats;
  const todayKey = todayStr || new Date().toLocaleDateString("en-CA");

  return (
    <div className="space-y-4">
      <h2 className="text-lg font-black text-foreground px-2">
        Estatísticas da Semana
      </h2>

      <div className="bg-card border border-border rounded-[2.5rem] p-7 shadow-sm">
        <div className="flex items-center justify-between mb-6">
          <div className="space-y-1">
            <span className="text-[10px] font-black uppercase tracking-widest text-muted-foreground">
              Balanço Semanal
            </span>
            <div className="flex items-center gap-2">
              <span
                className={`text-3xl font-black ${
                  weekBalance <= 0 ? "text-green-500" : "text-red-500"
                }`}
              >
                {weekBalance > 0 ? `+${weekBalance}` : weekBalance}
              </span>
              <span className="text-xs font-bold text-muted-foreground mt-2">
                kcal
              </span>
            </div>
          </div>
          <div
            className={`p-4 rounded-3xl ${
              weekBalance <= 0
                ? "bg-green-500/10 text-green-500"
                : "bg-red-500/10 text-red-500"
            }`}
          >
            {weekBalance <= 0 ? (
              <TrendingDown size={30} strokeWidth={2.5} />
            ) : (
              <TrendingUp size={30} strokeWidth={2.5} />
            )}
          </div>
        </div>

        <div className="h-60 w-full outline-none focus:outline-none [&_*]:outline-none">
          {isClient ? (
            <ResponsiveContainer width="100%" height="100%" minWidth={0}>
              <BarChart
                data={dailyStats}
                margin={{ top: 0, right: 0, left: -20, bottom: 0 }}
                barGap={-24}
                style={{ outline: "none" }}
              >
                <XAxis
                  dataKey="dayName"
                  axisLine={false}
                  tickLine={false}
                  tick={{ fontSize: 10, fill: "#a1a1aa", fontWeight: "900" }}
                />
                <YAxis
                  axisLine={false}
                  tickLine={false}
                  tick={{ fontSize: 10, fill: "#a1a1aa", fontWeight: "bold" }}
                />
                <Tooltip content={<FoodTooltip />} cursor={false} />
                <Bar
                  dataKey="goal"
                  fill="#27272a"
                  radius={[8, 8, 0, 0]}
                  barSize={24}
                  isAnimationActive={false}
                  activeBar={false}
                  stroke="none"
                />
                <Bar
                  dataKey="consumed"
                  radius={[8, 8, 0, 0]}
                  barSize={24}
                  name="consumed"
                  isAnimationActive={false}
                  activeBar={false}
                  stroke="none"
                >
                  {dailyStats.map((entry, index) => {
                    const isOverGoal = entry.consumed > entry.goal;
                    const isPastEmpty =
                      entry.date < todayKey && entry.consumed === 0;
                    return (
                      <Cell
                        key={`cell-${index}`}
                        fill={
                          isPastEmpty
                            ? "#52525b"
                            : isOverGoal
                              ? "#ef4444"
                              : "#22c55e"
                        }
                        fillOpacity={isPastEmpty ? 0.25 : isOverGoal ? 1 : 0.85}
                        stroke="none"
                      />
                    );
                  })}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          ) : (
            <div className="h-full w-full rounded-2xl bg-muted/20 animate-pulse" />
          )}
        </div>

        <div className="grid grid-cols-2 gap-4 mt-6">
          <div className="bg-muted/50 p-4 rounded-2xl flex flex-col items-center text-center">
            <Target size={16} className="text-muted-foreground mb-2" />
            <span className="text-sm font-black text-foreground">
              {weekTotalConsumed}
            </span>
            <span className="text-[10px] font-bold text-muted-foreground uppercase tracking-wider">
              Total Consumido
            </span>
          </div>
          <div className="bg-muted/50 p-4 rounded-2xl flex flex-col items-center text-center">
            <Flame size={16} className="text-muted-foreground mb-2" />
            <span className="text-sm font-black text-foreground">
              {kcalGoal * 7}
            </span>
            <span className="text-[10px] font-bold text-muted-foreground uppercase tracking-wider">
              Meta da Semana
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}
