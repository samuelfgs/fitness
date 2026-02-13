"use client";

import React from 'react';
import { AreaChart, Area, XAxis, Tooltip, ResponsiveContainer, YAxis, LabelList, CartesianGrid } from 'recharts';
import { format } from 'date-fns';
import { WeightMeasurement } from '@/lib/db/schema';

interface WeightEvolutionChartProps {
  weights: WeightMeasurement[];
}

export default function WeightEvolutionChart({ weights }: WeightEvolutionChartProps) {
  const sortedWeights = [...weights].sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime());
  
  const chartData = sortedWeights.map((w, index) => {
    const weight = (w.weight ?? 0) / 1000;
    
    // Calculate 7-day moving average
    const last7Days = sortedWeights.slice(Math.max(0, index - 6), index + 1);
    const avgWeight = last7Days.reduce((acc, curr) => acc + (curr.weight ?? 0), 0) / last7Days.length / 1000;

    return {
      date: format(new Date(w.date), 'dd/MM'),
      weight: weight as number | null,
      avgWeight: avgWeight as number | null,
      isRealData: true
    };
  });

  // Add a padding point one day before the first measurement
  if (sortedWeights.length > 0) {
    const firstDate = new Date(sortedWeights[0].date);
    const paddingDate = new Date(firstDate);
    paddingDate.setDate(firstDate.getDate() - 1);
    
    chartData.unshift({
      date: format(paddingDate, 'dd/MM'),
      weight: null,
      avgWeight: null,
      isRealData: false
    });
  }

  if (chartData.length < 2) {
    return (
      <div className="h-[80vh] max-h-[500px] bg-card rounded-[2rem] border border-border flex flex-col items-center justify-center mb-8 shadow-sm p-6 text-center">
        <p className="text-muted-foreground font-bold">Adicione pelo menos 2 registros para ver o gráfico.</p>
      </div>
    );
  }

  // Calculate min and max for Y axis based on user preference:
  // +/- 20 from min/max and rounded to nearest dec unit
  const weightValues = chartData
    .map(d => d.weight)
    .filter((w): w is number => w !== null);
  const minWeight = Math.min(...weightValues);
  const maxWeight = Math.max(...weightValues);
  
  const domainMin = Math.floor((minWeight - 10) / 10) * 10;
  const domainMax = Math.ceil((maxWeight) / 10) * 10;

  const ticks = [];
  for (let i = domainMin; i <= domainMax; i += 5) {
    ticks.push(i);
  }

  return (
    <div className="h-[80vh] max-h-[500px] bg-card rounded-[2rem] border border-border mb-8 shadow-sm p-4 overflow-hidden outline-none focus:outline-none [&_*]:outline-none">
      <ResponsiveContainer width="100%" height="100%">
        <AreaChart 
          data={chartData} 
          margin={{ top: 25, right: 20, left: 0, bottom: 20 }}
          accessibilityLayer={false}
          style={{ outline: 'none' }}
          tabIndex={-1}
        >
          <CartesianGrid strokeDasharray="3 3" stroke="#3f3f46" opacity={0.5} />
          <defs>
            <linearGradient id="colorWeight" x1="0" y1="0" x2="0" y2="1">
              <stop offset="5%" stopColor="#22c55e" stopOpacity={0.2}/>
              <stop offset="95%" stopColor="#22c55e" stopOpacity={0}/>
            </linearGradient>
            <linearGradient id="colorAvg" x1="0" y1="0" x2="0" y2="1">
              <stop offset="5%" stopColor="#3b82f6" stopOpacity={0.2}/>
              <stop offset="95%" stopColor="#3b82f6" stopOpacity={0}/>
            </linearGradient>
          </defs>
          <XAxis 
            dataKey="date" 
            axisLine={false} 
            tickLine={false} 
            tick={{fontSize: 10, fill: '#a1a1aa', fontWeight: 'bold'}} 
            dy={10}
          />
          <YAxis 
            hide={false}
            axisLine={false}
            tickLine={false}
            tick={{fontSize: 10, fill: '#a1a1aa', fontWeight: 'bold'}}
            domain={[domainMin, domainMax]}
            ticks={ticks}
            width={35}
            allowDecimals={false}
          />
          <Tooltip 
            contentStyle={{
                borderRadius: '20px', 
                border: '1px solid #3f3f46', 
                backgroundColor: '#18181b', 
                boxShadow: '0 10px 25px -5px rgb(0 0 0 / 0.5)', 
                fontWeight: 'bold',
                fontSize: '12px'
            }}
            itemStyle={{fontWeight: 'bold'}}
            labelStyle={{color: '#fafafa', marginBottom: '4px'}}
            formatter={(value: number, name: string) => {
              const label = name === 'weight' ? 'Peso' : 'Média (7d)';
              return [`${value.toFixed(1)} kg`, label];
            }}
          />
          <Area 
            type="monotone" 
            dataKey="avgWeight" 
            stroke="#3b82f6" 
            strokeWidth={3} 
            strokeDasharray="5 5"
            fillOpacity={1} 
            fill="url(#colorAvg)" 
            animationDuration={1500}
            connectNulls={false}
          />
          <Area 
            type="monotone" 
            dataKey="weight" 
            stroke="#22c55e" 
            strokeWidth={4} 
            fillOpacity={1} 
            fill="url(#colorWeight)" 
            animationDuration={1500}
            connectNulls={false}
            dot={(props: any) => {
              const { cx, cy, payload } = props;
              if (!payload.isRealData) return <></>;
              return <circle cx={cx} cy={cy} r={4} fill="#22c55e" strokeWidth={2} stroke="#fff" />;
            }}
          >
            <LabelList 
              dataKey="weight" 
              position="top"
              content={(props: any) => {
                const { x, y, value, index } = props;
                const total = chartData.length;
                const isFirstReal = index === 1; // index 0 is the padding
                const isLast = index === total - 1;

                if (!isFirstReal && !isLast) return null;

                return (
                  <g>
                    <circle cx={x} cy={y - 18} r={14} fill="#22c55e" />
                    <text 
                      x={x} 
                      y={y - 18} 
                      dy={4} 
                      fontSize={8} 
                      fill="#fff" 
                      textAnchor="middle" 
                      fontWeight="bold"
                    >
                      {value.toFixed(1)}
                    </text>
                  </g>
                );
              }}
            />
          </Area>
        </AreaChart>
      </ResponsiveContainer>
    </div>
  );
}
