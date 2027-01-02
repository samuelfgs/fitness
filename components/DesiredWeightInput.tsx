"use client";

import React, { useState } from "react";
import { Target } from "lucide-react";
import { Input } from "@/components/ui/Input";
import { Label } from "@/components/ui/Label";
import {
  type WeightInputUnit,
  formatNumber,
  gramsToUnit,
  kgToLbs,
  lbsToKg,
  setWeightInputUnitCookie,
} from "@/lib/weight";

interface DesiredWeightInputProps {
  initialGrams: number | null;
  initialUnit: WeightInputUnit;
}

export default function DesiredWeightInput({
  initialGrams,
  initialUnit,
}: DesiredWeightInputProps) {
  const [unit, setUnit] = useState<WeightInputUnit>(initialUnit);
  const [dirty, setDirty] = useState(false);
  const [value, setValue] = useState(() =>
    initialGrams != null
      ? formatNumber(gramsToUnit(initialGrams, initialUnit), 1)
      : ""
  );

  const handleUnitChange = (nextUnit: WeightInputUnit) => {
    setUnit(nextUnit);
    setWeightInputUnitCookie(nextUnit);
    if (!dirty && initialGrams != null) {
      setValue(formatNumber(gramsToUnit(initialGrams, nextUnit), 1));
    }
  };

  const parsed = parseFloat(value.replace(",", "."));
  const hasValidPreview = Number.isFinite(parsed) && parsed > 0;
  const otherUnit: WeightInputUnit = unit === "kg" ? "lbs" : "kg";
  const converted = hasValidPreview
    ? unit === "kg"
      ? kgToLbs(parsed)
      : lbsToKg(parsed)
    : null;

  return (
    <div className="space-y-2">
      <input type="hidden" name="desiredWeightUnit" value={unit} />

      <div className="flex items-center justify-between gap-2">
        <Label htmlFor="desiredWeight" className="flex items-center space-x-2">
          <Target size={16} className="text-primary" />
          <span>Peso Desejado ({unit})</span>
        </Label>

        <div
          role="group"
          aria-label="Unidade do peso desejado"
          className="inline-grid grid-cols-2 gap-0.5 bg-background/80 p-0.5 rounded-lg border border-border"
        >
          {(["kg", "lbs"] as WeightInputUnit[]).map((option) => (
            <button
              key={option}
              type="button"
              onClick={() => handleUnitChange(option)}
              aria-pressed={unit === option}
              className={`px-2 py-0.5 rounded-md text-[10px] font-black uppercase tracking-wider transition-all ${
                unit === option
                  ? "bg-primary text-primary-foreground shadow-sm"
                  : "text-muted-foreground hover:text-foreground"
              }`}
            >
              {option}
            </button>
          ))}
        </div>
      </div>

      <Input
        id="desiredWeight"
        name="desiredWeight"
        type="number"
        step="0.1"
        placeholder={unit === "kg" ? "Ex: 75.0" : "Ex: 165.0"}
        value={value}
        onChange={(e) => {
          setDirty(true);
          setValue(e.target.value);
        }}
        className="bg-background/50 border-border rounded-xl h-12"
      />

      {converted !== null && (
        <p className="text-[10px] text-muted-foreground font-bold px-1 italic">
          ≈ {formatNumber(converted, 1)} {otherUnit}
        </p>
      )}
    </div>
  );
}
