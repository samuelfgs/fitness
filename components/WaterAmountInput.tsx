"use client";

import React, { useState } from "react";
import { GlassWater } from "lucide-react";

export function WaterAmountInput() {
  const [amount, setAmount] = useState("");
  const presets = [250, 500, 750, 1000];

  return (
    <div className="space-y-4">
      <div className="space-y-2">
        <label className="text-xs font-black uppercase tracking-widest text-muted-foreground ml-1 flex items-center gap-2">
          <GlassWater size={14} className="text-blue-500" /> Quantidade
        </label>
        <div className="relative">
          <input
            type="number"
            name="amount"
            step="1"
            min="1"
            value={amount}
            onChange={(e) => setAmount(e.target.value)}
            className="w-full bg-muted/50 border-none rounded-2xl p-5 text-4xl font-black focus:ring-2 focus:ring-primary pr-16 text-foreground"
            placeholder="0"
            autoFocus
            required
          />
          <span className="absolute right-5 top-1/2 -translate-y-1/2 text-muted-foreground font-bold text-sm uppercase tracking-widest">
            ml
          </span>
        </div>
      </div>

      <div className="grid grid-cols-4 gap-2">
        {presets.map((preset) => (
          <button
            key={preset}
            type="button"
            onClick={() => setAmount(String(preset))}
            className={`py-2.5 rounded-xl font-black text-xs border transition-all active:scale-95 ${
              Number(amount) === preset
                ? "bg-blue-500 text-white border-blue-500"
                : "bg-blue-500/10 text-blue-400 border-blue-500/20 hover:bg-blue-500/20"
            }`}
          >
            {preset >= 1000 ? `${preset / 1000}L` : `${preset}ml`}
          </button>
        ))}
      </div>
    </div>
  );
}
