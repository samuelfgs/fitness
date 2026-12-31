"use client";

import React, { useSyncExternalStore } from "react";
import {
  AreaChart,
  Area,
  XAxis,
  Tooltip,
  ResponsiveContainer,
  YAxis,
  LabelList,
  CartesianGrid,
} from "recharts";
import { WeightMeasurement } from "@/lib/db/schema";
import { DEFAULT_TIMEZONE, formatDateBR } from "@/lib/utils";

interface WeightEvolutionChartProps {
  weights: WeightMeasurement[];
  timezone?: string;
}

interface ChartPoint {
  key: string;
  date: string;
  weight: number | null;
  avgWeight: number | null;
  isRealData: boolean;
}

interface DotRenderProps {
  cx?: number;
  cy?: number;
  payload?: ChartPoint;
}

interface LabelRenderProps {
  x?: number | string;
  y?: number | string;
  value?: number | string | null;
  index?: number;
}

const subscribeNoop = () => () => {};
const getClientSnapshot = () => true;
const getServerSnapshot = () => false;

const SEVEN_DAYS_MS = 6 * 24 * 60 * 60 * 1000;

export default function WeightEvolutionChart({
  weights,
  timezone = DEFAULT_TIMEZONE,
}: WeightEvolutionChartProps) {
  const isClient = useSyncExternalStore(
    subscribeNoop,
    getClientSnapshot,
    getServerSnapshot
  );

  const sortedWeights = [...weights]
    .filter((w) => w.weight !== null)
    .sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime());

  if (sortedWeights.length < 2) {
    return (
      <div className="h-[340px] bg-card rounded-[2rem] border border-border flex flex-col items-center justify-center mb-8 shadow-sm p-6 text-center">
        <p className="text-muted-foreground font-bold">
          Adicione pelo menos 2 registros para ver o gráfico.
        </p>
      </div>
    );
  }

  // True 7-calendar-day moving average
  const chartData: ChartPoint[] = sortedWeights.map((w) => {
    const entryTime = new Date(w.date).getTime();
    const windowStart = entryTime - SEVEN_DAYS_MS;
    const inWindow = sortedWeights.filter((other) => {
      const t = new Date(other.date).getTime();
      return t >= windowStart && t <= entryTime;
    });
    const avgWeight =
      inWindow.reduce((acc, curr) => acc + (curr.weight ?? 0), 0) /
      inWindow.length /
      1000;

    return {
      key: w.id,
      date: formatDateBR(w.date, timezone, {
        day: "2-digit",
        month: "2-digit",
      }),
      weight: (w.weight ?? 0) / 1000,
      avgWeight,
      isRealData: true,
    };
  });

  const weightValues = chartData
    .map((d) => d.weight)
    .filter((w): w is number => w !== null);
  const minWeight = Math.min(...weightValues);
  const maxWeight = Math.max(...weightValues);

  const domainMin = Math.floor(minWeight - 2);
  const domainMax = Math.ceil(maxWeight + 2);
  const totalReal = chartData.length;

  return (
    <div className="bg-card rounded-[2rem] border border-border mb-8 shadow-sm p-4 overflow-hidden outline-none focus:outline-none [&_*]:outline-none">
      <div className="flex items-center justify-end gap-4 px-2 pb-2 text-[10px] font-black uppercase tracking-wider text-muted-foreground">
        <div className="flex items-center gap-1.5">
          <span className="h-2 w-2 rounded-full bg-green-500" />
          <span>Peso</span>
        </div>
        <div className="flex items-center gap-1.5">
          <span className="h-0.5 w-3 border-t-2 border-dashed border-blue-500" />
          <span>Média 7d</span>
        </div>
      </div>

      <div className="h-[340px] w-full">
        {isClient ? (
          <ResponsiveContainer width="100%" height="100%" minWidth={0}>
            <AreaChart
              data={chartData}
              margin={{ top: 28, right: 20, left: 0, bottom: 10 }}
              style={{ outline: "none" }}
            >
              <CartesianGrid strokeDasharray="3 3" stroke="#3f3f46" opacity={0.4} />
              <defs>
                <linearGradient id="colorWeight" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="#22c55e" stopOpacity={0.22} />
                  <stop offset="95%" stopColor="#22c55e" stopOpacity={0} />
                </linearGradient>
                <linearGradient id="colorAvg" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="#3b82f6" stopOpacity={0.18} />
                  <stop offset="95%" stopColor="#3b82f6" stopOpacity={0} />
                </linearGradient>
              </defs>
              <XAxis
                dataKey="date"
                axisLine={false}
                tickLine={false}
                tick={{ fontSize: 10, fill: "#a1a1aa", fontWeight: "bold" }}
                dy={8}
              />
              <YAxis
                axisLine={false}
                tickLine={false}
                tick={{ fontSize: 10, fill: "#a1a1aa", fontWeight: "bold" }}
                domain={[domainMin, domainMax]}
                width={34}
                allowDecimals={false}
              />
              <Tooltip
                contentStyle={{
                  borderRadius: "20px",
                  border: "1px solid #3f3f46",
                  backgroundColor: "#18181b",
                  boxShadow: "0 10px 25px -5px rgb(0 0 0 / 0.5)",
                  fontWeight: "bold",
                  fontSize: "12px",
                }}
                itemStyle={{ fontWeight: "bold" }}
                labelStyle={{ color: "#fafafa", marginBottom: "4px" }}
                formatter={(value, name) => {
                  const num = Number(value);
                  const label = name === "weight" ? "Peso" : "Média (7d)";
                  return [`${num.toFixed(2)} kg`, label];
                }}
              />
              <Area
                type="monotone"
                dataKey="avgWeight"
                stroke="#3b82f6"
                strokeWidth={2.5}
                strokeDasharray="5 5"
                fillOpacity={1}
                fill="url(#colorAvg)"
                isAnimationActive={false}
              />
              <Area
                type="monotone"
                dataKey="weight"
                stroke="#22c55e"
                strokeWidth={3}
                fillOpacity={1}
                fill="url(#colorWeight)"
                isAnimationActive={false}
                dot={(props: DotRenderProps) => {
                  if (!props.payload?.isRealData || props.cx == null || props.cy == null) {
                    return <g key={props.payload?.key || "empty"} />;
                  }
                  return (
                    <circle
                      key={props.payload.key}
                      cx={props.cx}
                      cy={props.cy}
                      r={3.5}
                      fill="#22c55e"
                      strokeWidth={1.5}
                      stroke="#fff"
                    />
                  );
                }}
              >
                <LabelList
                  dataKey="weight"
                  position="top"
                  content={(props: LabelRenderProps) => {
                    const { x, y, value, index } = props;
                    if (
                      value == null ||
                      x == null ||
                      y == null ||
                      (index !== 0 && index !== totalReal - 1)
                    ) {
                      return null;
                    }
                    const nx = Number(x);
                    const ny = Number(y);
                    const nv = Number(value);
                    return (
                      <g>
                        <circle cx={nx} cy={ny - 18} r={14} fill="#22c55e" />
                        <text
                          x={nx}
                          y={ny - 18}
                          dy={3.5}
                          fontSize={8}
                          fill="#fff"
                          textAnchor="middle"
                          fontWeight="bold"
                        >
                          {nv.toFixed(1)}
                        </text>
                      </g>
                    );
                  }}
                />
              </Area>
            </AreaChart>
          </ResponsiveContainer>
        ) : (
          <div className="h-full w-full rounded-2xl bg-muted/20 animate-pulse" />
        )}
      </div>
    </div>
  );
}
