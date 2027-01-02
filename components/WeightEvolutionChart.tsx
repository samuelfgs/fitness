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
import {
  type WeightDisplayUnit,
  DEFAULT_WEIGHT_DISPLAY_UNIT,
  gramsToKg,
  gramsToLbs,
  kgToLbs,
} from "@/lib/weight";

interface WeightEvolutionChartProps {
  weights: WeightMeasurement[];
  timezone?: string;
  displayUnit?: WeightDisplayUnit;
}

interface ChartPoint {
  key: string;
  date: string;
  weightKg: number;
  weightLbs: number;
  avgWeightKg: number;
  avgWeightLbs: number;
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
  displayUnit = DEFAULT_WEIGHT_DISPLAY_UNIT,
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
    const avgGrams =
      inWindow.reduce((acc, curr) => acc + (curr.weight ?? 0), 0) /
      inWindow.length;
    const weightGrams = w.weight ?? 0;

    return {
      key: w.id,
      date: formatDateBR(w.date, timezone, {
        day: "2-digit",
        month: "2-digit",
      }),
      weightKg: gramsToKg(weightGrams),
      weightLbs: gramsToLbs(weightGrams),
      avgWeightKg: gramsToKg(avgGrams),
      avgWeightLbs: gramsToLbs(avgGrams),
      isRealData: true,
    };
  });

  const isLbsOnly = displayUnit === "lbs";
  const isBoth = displayUnit === "both";

  const kgValues = chartData.map((d) => d.weightKg);
  const lbsValues = chartData.map((d) => d.weightLbs);

  const domainMinKg = Math.floor(Math.min(...kgValues) - 2);
  const domainMaxKg = Math.ceil(Math.max(...kgValues) + 2);
  const domainMinLbs = Math.floor(Math.min(...lbsValues) - 4);
  const domainMaxLbs = Math.ceil(Math.max(...lbsValues) + 4);

  const primaryDataKey = isLbsOnly ? "weightLbs" : "weightKg";
  const avgDataKey = isLbsOnly ? "avgWeightLbs" : "avgWeightKg";
  const primaryDomain: [number, number] = isLbsOnly
    ? [domainMinLbs, domainMaxLbs]
    : [domainMinKg, domainMaxKg];
  const totalReal = chartData.length;

  return (
    <div className="bg-card rounded-[2rem] border border-border mb-8 shadow-sm p-4 overflow-hidden outline-none focus:outline-none [&_*]:outline-none">
      <div className="flex items-center justify-between gap-2 px-2 pb-2 text-[10px] font-black uppercase tracking-wider text-muted-foreground">
        <span>{isLbsOnly ? "lbs" : "kg"}</span>
        <div className="flex items-center gap-4">
          <div className="flex items-center gap-1.5">
            <span className="h-2 w-2 rounded-full bg-green-500" />
            <span>Peso</span>
          </div>
          <div className="flex items-center gap-1.5">
            <span className="h-0.5 w-3 border-t-2 border-dashed border-blue-500" />
            <span>Média 7d</span>
          </div>
        </div>
        <span className="min-w-[1.5rem] text-right">
          {isBoth ? "lbs" : ""}
        </span>
      </div>

      <div className="h-[340px] w-full">
        {isClient ? (
          <ResponsiveContainer width="100%" height="100%" minWidth={0}>
            <AreaChart
              data={chartData}
              margin={{ top: 28, right: isBoth ? 4 : 20, left: 0, bottom: 10 }}
              style={{ outline: "none" }}
            >
              <CartesianGrid
                strokeDasharray="3 3"
                stroke="#3f3f46"
                opacity={0.4}
              />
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
                yAxisId="primary"
                axisLine={false}
                tickLine={false}
                tick={{ fontSize: 10, fill: "#a1a1aa", fontWeight: "bold" }}
                domain={primaryDomain}
                width={isLbsOnly ? 38 : 34}
                allowDecimals={false}
              />
              {isBoth && (
                <YAxis
                  yAxisId="lbs"
                  orientation="right"
                  axisLine={false}
                  tickLine={false}
                  tick={{ fontSize: 10, fill: "#a1a1aa", fontWeight: "bold" }}
                  domain={[kgToLbs(domainMinKg), kgToLbs(domainMaxKg)]}
                  width={36}
                  allowDecimals={false}
                  tickFormatter={(v) => String(Math.round(Number(v)))}
                />
              )}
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
                  const label = name === primaryDataKey ? "Peso" : "Média (7d)";
                  if (displayUnit === "lbs") {
                    return [`${num.toFixed(1)} lbs`, label];
                  }
                  if (displayUnit === "kg") {
                    return [`${num.toFixed(2)} kg`, label];
                  }
                  return [
                    `${num.toFixed(2)} kg • ${kgToLbs(num).toFixed(1)} lbs`,
                    label,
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
              <Area
                yAxisId="primary"
                type="monotone"
                dataKey={avgDataKey}
                stroke="#3b82f6"
                strokeWidth={2.5}
                strokeDasharray="5 5"
                fillOpacity={1}
                fill="url(#colorAvg)"
                isAnimationActive={false}
              />
              <Area
                yAxisId="primary"
                type="monotone"
                dataKey={primaryDataKey}
                stroke="#22c55e"
                strokeWidth={3}
                fillOpacity={1}
                fill="url(#colorWeight)"
                isAnimationActive={false}
                dot={(props: DotRenderProps) => {
                  if (
                    !props.payload?.isRealData ||
                    props.cx == null ||
                    props.cy == null
                  ) {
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
                  dataKey={primaryDataKey}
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
                    const radius = isLbsOnly ? 16 : 14;
                    const fontSize = isLbsOnly ? 7.5 : 8;
                    return (
                      <g>
                        <circle
                          cx={nx}
                          cy={ny - 18}
                          r={radius}
                          fill="#22c55e"
                        />
                        <text
                          x={nx}
                          y={ny - 18}
                          dy={3.5}
                          fontSize={fontSize}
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
