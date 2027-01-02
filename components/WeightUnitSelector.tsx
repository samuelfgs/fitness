"use client";

import React from "react";
import type { WeightDisplayUnit } from "@/lib/weight";

interface WeightUnitSelectorProps {
  value: WeightDisplayUnit;
  onChange: (unit: WeightDisplayUnit) => void;
  compact?: boolean;
}

const OPTIONS: { value: WeightDisplayUnit; label: string }[] = [
  { value: "both", label: "Ambos" },
  { value: "kg", label: "kg" },
  { value: "lbs", label: "lbs" },
];

export default function WeightUnitSelector({
  value,
  onChange,
  compact = false,
}: WeightUnitSelectorProps) {
  return (
    <div
      role="group"
      aria-label="Unidade de exibição de peso"
      className={
        compact
          ? "inline-grid grid-cols-3 gap-1 bg-muted/60 p-1 rounded-xl border border-border"
          : "grid grid-cols-3 gap-2 bg-card p-1.5 rounded-2xl border border-border"
      }
    >
      {OPTIONS.map((option) => (
        <button
          key={option.value}
          type="button"
          onClick={() => onChange(option.value)}
          aria-pressed={value === option.value}
          className={
            compact
              ? `px-2.5 py-1 rounded-lg text-[10px] font-black uppercase tracking-wider transition-all ${
                  value === option.value
                    ? "bg-primary text-primary-foreground shadow-sm"
                    : "text-muted-foreground hover:text-foreground"
                }`
              : `py-2 rounded-xl text-xs font-black uppercase tracking-wider transition-all ${
                  value === option.value
                    ? "bg-primary text-primary-foreground shadow"
                    : "text-muted-foreground hover:text-foreground"
                }`
          }
        >
          {option.label}
        </button>
      ))}
    </div>
  );
}
