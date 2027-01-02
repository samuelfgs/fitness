"use client";

import React, { useState } from "react";
import { ArrowLeft, Calendar, Check, Scale } from "lucide-react";
import Link from "next/link";
import { logWeight } from "@/app/actions/weight";
import { SubmitButton } from "@/components/SubmitButton";
import {
  type WeightInputUnit,
  formatNumber,
  kgToLbs,
  lbsToKg,
  setWeightInputUnitCookie,
} from "@/lib/weight";

interface LogWeightFormProps {
  defaultDate: string;
  initialUnit: WeightInputUnit;
}

export default function LogWeightForm({
  defaultDate,
  initialUnit,
}: LogWeightFormProps) {
  const [unit, setUnit] = useState<WeightInputUnit>(initialUnit);
  const [rawValue, setRawValue] = useState("");

  const handleUnitChange = (nextUnit: WeightInputUnit) => {
    setUnit(nextUnit);
    setWeightInputUnitCookie(nextUnit);
  };

  const parsed = parseFloat(rawValue.replace(",", "."));
  const hasValidPreview = Number.isFinite(parsed) && parsed > 0;
  const otherUnit: WeightInputUnit = unit === "kg" ? "lbs" : "kg";
  const convertedValue = hasValidPreview
    ? unit === "kg"
      ? kgToLbs(parsed)
      : lbsToKg(parsed)
    : null;

  return (
    <form action={logWeight} className="min-h-screen flex flex-col bg-background">
      <input type="hidden" name="unit" value={unit} />

      <div className="px-6 py-6 border-b border-border flex items-center justify-between">
        <Link
          href="/weight"
          aria-label="Voltar"
          className="p-2 -ml-2 text-foreground bg-muted rounded-xl hover:bg-muted/80 transition-colors"
        >
          <ArrowLeft size={24} />
        </Link>
        <h1 className="text-xl font-black text-foreground tracking-tight">
          Registrar Peso
        </h1>
        <div className="w-10" />
      </div>

      <div className="flex-1 p-6 space-y-6 pt-10 pb-36">
        <div className="space-y-2">
          <div className="flex items-center justify-between gap-3">
            <label
              htmlFor="weight-input"
              className="text-xs font-black uppercase tracking-widest text-muted-foreground ml-1 flex items-center gap-2"
            >
              <Scale size={14} className="text-emerald-500" /> Peso Atual
            </label>

            <div
              role="group"
              aria-label="Unidade de peso"
              className="inline-grid grid-cols-2 gap-1 bg-card p-1 rounded-xl border border-border"
            >
              {(["kg", "lbs"] as WeightInputUnit[]).map((option) => (
                <button
                  key={option}
                  type="button"
                  onClick={() => handleUnitChange(option)}
                  aria-pressed={unit === option}
                  className={`px-3 py-1 rounded-lg text-xs font-black uppercase tracking-wider transition-all ${
                    unit === option
                      ? "bg-primary text-primary-foreground shadow"
                      : "text-muted-foreground hover:text-foreground"
                  }`}
                >
                  {option}
                </button>
              ))}
            </div>
          </div>

          <div className="relative">
            <input
              id="weight-input"
              type="number"
              name="weight"
              step="any"
              min={unit === "kg" ? 20 : 44}
              max={unit === "kg" ? 400 : 880}
              value={rawValue}
              onChange={(e) => setRawValue(e.target.value)}
              className="w-full bg-muted/50 border-none rounded-2xl p-5 text-4xl font-black focus:ring-2 focus:ring-primary pr-20 text-foreground"
              placeholder="0.0"
              autoFocus
              required
            />
            <span className="absolute right-5 top-1/2 -translate-y-1/2 text-muted-foreground font-bold text-sm uppercase tracking-widest">
              {unit}
            </span>
          </div>

          <p className="text-xs font-bold text-muted-foreground ml-1 min-h-[1rem]">
            {convertedValue !== null
              ? `≈ ${formatNumber(convertedValue, 1)} ${otherUnit}`
              : `Digite seu peso em ${unit} (será exibido em kg e lbs).`}
          </p>
        </div>

        <div className="space-y-2">
          <label
            htmlFor="date-input"
            className="text-xs font-black uppercase tracking-widest text-muted-foreground ml-1 flex items-center gap-2"
          >
            <Calendar size={14} className="text-primary" /> Data
          </label>
          <input
            id="date-input"
            type="date"
            name="date"
            defaultValue={defaultDate}
            className="w-full bg-muted/50 border-none rounded-2xl p-4 font-bold text-foreground focus:ring-2 focus:ring-primary"
            required
          />
        </div>

        <div className="bg-muted/30 p-6 rounded-[2rem] border border-border/50 text-center space-y-2">
          <p className="text-foreground font-black text-lg italic uppercase tracking-tighter">
            Mantenha a constância!
          </p>
          <p className="text-sm text-muted-foreground font-bold leading-relaxed">
            Acompanhar seu peso regularmente ajuda você a ver o progresso geral
            da sua jornada.
          </p>
        </div>
      </div>

      <div className="p-6 fixed bottom-0 left-0 right-0 max-w-md mx-auto bg-background/80 backdrop-blur-lg border-t border-border z-10 pb-[calc(1.5rem+env(safe-area-inset-bottom))]">
        <SubmitButton className="w-full bg-primary text-primary-foreground font-black text-xl py-5 rounded-2xl shadow-xl shadow-primary/20 hover:bg-primary/90 transition-all active:scale-95 flex items-center justify-center gap-3">
          <Check size={28} strokeWidth={3} />
          Salvar Registro
        </SubmitButton>
      </div>
    </form>
  );
}
