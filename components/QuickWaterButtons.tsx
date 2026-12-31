"use client";

import React, { useState, useTransition } from "react";
import { Check, Droplets, Loader2 } from "lucide-react";
import { quickLogWater } from "@/app/actions/water";

interface QuickWaterButtonsProps {
  presets?: number[];
  variant?: "compact" | "full";
}

export function QuickWaterButtons({
  presets = [250, 500],
  variant = "compact",
}: QuickWaterButtonsProps) {
  const [isPending, startTransition] = useTransition();
  const [activeAmount, setActiveAmount] = useState<number | null>(null);
  const [doneAmount, setDoneAmount] = useState<number | null>(null);

  const handleAdd = (amount: number) => {
    setActiveAmount(amount);
    setDoneAmount(null);
    startTransition(async () => {
      try {
        await quickLogWater(amount);
        setDoneAmount(amount);
        setTimeout(() => {
          setDoneAmount((prev) => (prev === amount ? null : prev));
        }, 1400);
      } catch (err) {
        console.error("Failed to quick log water:", err);
      } finally {
        setActiveAmount(null);
      }
    });
  };

  if (variant === "full") {
    return (
      <div className="grid grid-cols-4 gap-2">
        {presets.map((amount) => {
          const isLoading = isPending && activeAmount === amount;
          const isDone = doneAmount === amount;
          return (
            <button
              key={amount}
              type="button"
              disabled={isPending}
              onClick={() => handleAdd(amount)}
              className="flex flex-col items-center justify-center gap-1 py-3 px-2 rounded-2xl bg-blue-500/10 hover:bg-blue-500/20 border border-blue-500/20 text-blue-400 font-black text-xs active:scale-95 transition-all disabled:opacity-60"
            >
              {isLoading ? (
                <Loader2 size={14} className="animate-spin" />
              ) : isDone ? (
                <Check size={14} className="text-emerald-400" />
              ) : (
                <Droplets size={14} />
              )}
              <span>+{amount >= 1000 ? `${amount / 1000}L` : `${amount}ml`}</span>
            </button>
          );
        })}
      </div>
    );
  }

  return (
    <div className="flex gap-1.5 mt-3">
      {presets.map((amount) => {
        const isLoading = isPending && activeAmount === amount;
        const isDone = doneAmount === amount;
        return (
          <button
            key={amount}
            type="button"
            disabled={isPending}
            onClick={() => handleAdd(amount)}
            className="flex-1 inline-flex items-center justify-center gap-1 py-1.5 px-2 rounded-xl bg-blue-500/10 hover:bg-blue-500/20 text-blue-400 text-[10px] font-black active:scale-95 transition-all disabled:opacity-60"
          >
            {isLoading ? (
              <Loader2 size={11} className="animate-spin" />
            ) : isDone ? (
              <Check size={11} className="text-emerald-400" />
            ) : null}
            <span>+{amount}</span>
          </button>
        );
      })}
    </div>
  );
}
