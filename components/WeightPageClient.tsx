"use client";

import React, { useState, useTransition } from "react";
import Link from "next/link";
import { Star } from "lucide-react";
import { WeightMeasurement } from "@/lib/db/schema";
import WeightEvolutionChart from "@/components/WeightEvolutionChart";
import WeightUnitSelector from "@/components/WeightUnitSelector";
import { DeleteWeightButton } from "@/components/DeleteWeightButton";
import { setAsReference } from "@/app/actions/weight";
import { formatDateBR } from "@/lib/utils";
import {
  type WeightDisplayUnit,
  formatWeightWithUnit,
  setWeightDisplayUnitCookie,
} from "@/lib/weight";

interface WeightPageClientProps {
  weights: WeightMeasurement[];
  timezone: string;
  initialDisplayUnit: WeightDisplayUnit;
}

export default function WeightPageClient({
  weights,
  timezone,
  initialDisplayUnit,
}: WeightPageClientProps) {
  const [displayUnit, setDisplayUnit] =
    useState<WeightDisplayUnit>(initialDisplayUnit);
  const [isPending, startTransition] = useTransition();
  const [pendingId, setPendingId] = useState<string | null>(null);

  const handleUnitChange = (nextUnit: WeightDisplayUnit) => {
    setDisplayUnit(nextUnit);
    setWeightDisplayUnitCookie(nextUnit);
  };

  const handleSetReference = (id: string) => {
    setPendingId(id);
    startTransition(async () => {
      try {
        await setAsReference(id);
      } finally {
        setPendingId(null);
      }
    });
  };

  return (
    <div className="flex-1 p-6">
      <div className="mb-6">
        <WeightUnitSelector value={displayUnit} onChange={handleUnitChange} />
      </div>

      <WeightEvolutionChart
        weights={weights}
        timezone={timezone}
        displayUnit={displayUnit}
      />

      <div className="space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="text-xl font-black text-foreground tracking-tight">
            Histórico
          </h2>
          <span className="text-xs font-bold text-muted-foreground">
            {weights.length} registros
          </span>
        </div>

        {weights.length === 0 ? (
          <div className="text-center py-12 bg-card rounded-[2rem] border-2 border-dashed border-border">
            <p className="text-muted-foreground font-bold mb-4">
              Nenhum registro encontrado.
            </p>
            <Link
              href="/log/weight"
              className="text-primary font-black text-sm bg-primary/10 px-6 py-3 rounded-2xl inline-block active:scale-95 transition-all hover:bg-primary/20"
            >
              + Registrar Peso
            </Link>
          </div>
        ) : (
          <div className="bg-card rounded-2xl border border-border overflow-hidden">
            <table className="w-full">
              <thead className="bg-muted/50">
                <tr>
                  <th className="px-4 py-4 text-left text-xs font-black text-muted-foreground uppercase tracking-widest">
                    Data
                  </th>
                  <th className="px-4 py-4 text-right text-xs font-black text-muted-foreground uppercase tracking-widest">
                    Peso
                  </th>
                  <th className="px-2 py-4 text-right text-xs font-black text-muted-foreground uppercase tracking-widest">
                    Ações
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {weights.map((entry) => {
                  const grams = entry.weight ?? 0;
                  return (
                    <tr key={entry.id}>
                      <td className="px-4 py-4 text-sm font-bold text-foreground">
                        {formatDateBR(entry.date, timezone)}
                      </td>
                      <td className="px-4 py-4 text-right">
                        {displayUnit === "both" ? (
                          <div className="flex flex-col items-end leading-tight">
                            <span className="text-sm font-black text-foreground">
                              {formatWeightWithUnit(grams, "kg", 2, true)}
                            </span>
                            <span className="text-xs font-bold text-muted-foreground">
                              {formatWeightWithUnit(grams, "lbs", 1, true)}
                            </span>
                          </div>
                        ) : (
                          <span className="text-sm font-black text-foreground">
                            {formatWeightWithUnit(
                              grams,
                              displayUnit,
                              displayUnit === "kg" ? 2 : 1,
                              true
                            )}
                          </span>
                        )}
                      </td>
                      <td className="px-2 py-4 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-0.5">
                          <button
                            type="button"
                            onClick={() => handleSetReference(entry.id)}
                            disabled={isPending && pendingId === entry.id}
                            aria-label={
                              entry.isReference
                                ? "Referência atual"
                                : "Definir como referência"
                            }
                            className={`p-2 rounded-lg transition-colors disabled:opacity-50 ${
                              entry.isReference
                                ? "text-yellow-500 bg-yellow-500/10"
                                : "text-muted-foreground hover:bg-muted"
                            }`}
                            title={
                              entry.isReference
                                ? "Referência atual"
                                : "Definir como referência"
                            }
                          >
                            <Star
                              size={16}
                              fill={entry.isReference ? "currentColor" : "none"}
                            />
                          </button>
                          <DeleteWeightButton id={entry.id} />
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
