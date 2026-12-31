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
import { Droplets, Target, Info } from "lucide-react";

interface DailyStat {
  date: string;
  dayName: string;
  consumed: number;
  goal: number;
}

interface WaterStatsProps {
  stats: {
    dailyStats: DailyStat[];
    waterGoal: number;
    weekTotalConsumed: number;
    weekTotalGoal: number;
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

function WaterTooltip({ active, payload, label }: CustomTooltipProps) {
  if (!active || !payload || payload.length === 0) return null;
  const data = payload[0].payload;
  const progress = (data.consumed / data.goal) * 100;
  return (
    <div className="bg-zinc-900 border border-zinc-800 p-4 rounded-[20px] shadow-2xl">
      <p className="text-zinc-400 text-[10px] font-black uppercase tracking-widest mb-2">
        {label}
      </p>
      <div className="space-y-1">
        <div className="flex items-center justify-between gap-8">
          <span className="text-zinc-500 text-xs font-bold">Consumido</span>
          <span className="text-white text-sm font-black">
            {data.consumed} ml
          </span>
        </div>
        <div className="flex items-center justify-between gap-8">
          <span className="text-zinc-500 text-xs font-bold">Meta</span>
          <span className="text-zinc-400 text-sm font-black">
            {data.goal} ml
          </span>
        </div>
        <div className="flex items-center justify-between gap-8 pt-1 border-t border-zinc-800 mt-1">
          <span className="text-zinc-500 text-xs font-bold">Progresso</span>
          <span
            className={`text-sm font-black ${
              progress >= 100 ? "text-blue-500" : "text-zinc-400"
            }`}
          >
            {progress.toFixed(0)}%
          </span>
        </div>
      </div>
    </div>
  );
}

const subscribeNoop = () => () => {};
const getClientSnapshot = () => true;
const getServerSnapshot = () => false;

export default function WaterStats({ stats }: WaterStatsProps) {
  const isClient = useSyncExternalStore(
    subscribeNoop,
    getClientSnapshot,
    getServerSnapshot
  );
  const { dailyStats, waterGoal, weekTotalConsumed, weekTotalGoal } = stats;

  return (
    <div className="space-y-4">
      <h2 className="text-lg font-black text-foreground px-2">
        Estatísticas da Semana
      </h2>

      <div className="bg-card border border-border rounded-[2.5rem] p-7 shadow-sm">
        <div className="flex items-center justify-between mb-6">
          <div className="space-y-1">
            <span className="text-[10px] font-black uppercase tracking-widest text-muted-foreground">
              Total da Semana
            </span>
            <div className="flex items-center gap-2">
              <span className="text-3xl font-black text-blue-500">
                {(weekTotalConsumed / 1000).toFixed(1)}
              </span>
              <span className="text-xs font-bold text-muted-foreground mt-2">
                Litros
              </span>
            </div>
          </div>
          <div className="p-4 rounded-3xl bg-blue-500/10 text-blue-500">
            <Droplets size={30} strokeWidth={2.5} />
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
                <Tooltip content={<WaterTooltip />} cursor={false} />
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
                  isAnimationActive={false}
                  activeBar={false}
                  stroke="none"
                >
                  {dailyStats.map((entry, index) => {
                    const isMet = entry.consumed >= entry.goal;
                    return (
                      <Cell
                        key={`cell-${index}`}
                        fill={isMet ? "#3b82f6" : "#60a5fa"}
                        fillOpacity={isMet ? 1 : 0.8}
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
              {(weekTotalGoal / 1000).toFixed(1)}L
            </span>
            <span className="text-[10px] font-bold text-muted-foreground uppercase tracking-wider">
              Meta Semanal
            </span>
          </div>
          <div className="bg-muted/50 p-4 rounded-2xl flex flex-col items-center text-center">
            <Info size={16} className="text-muted-foreground mb-2" />
            <span className="text-sm font-black text-foreground">
              {waterGoal}ml
            </span>
            <span className="text-[10px] font-bold text-muted-foreground uppercase tracking-wider">
              Meta Diária
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}
