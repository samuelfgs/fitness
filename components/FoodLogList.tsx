"use client";

import React, { useState, useTransition } from "react";
import Link from "next/link";
import { Check, Loader2, Trash2, Utensils, X } from "lucide-react";
import { deleteFoodItem, deleteFoodLog } from "@/app/actions/food";
import type { FoodItemData } from "@/lib/types";

interface FoodLogRow {
  id: string;
  mealName: string;
  totalCalories: number;
  totalProtein: number | null;
  totalCarbs: number | null;
  totalFat: number | null;
  content: FoodItemData[];
}

interface FoodLogListProps {
  logs: FoodLogRow[];
}

export function FoodLogList({ logs }: FoodLogListProps) {
  const [confirmKey, setConfirmKey] = useState<string | null>(null);
  const [pendingKey, setPendingKey] = useState<string | null>(null);
  const [, startTransition] = useTransition();

  const handleDeleteMeal = (id: string) => {
    setPendingKey(id);
    startTransition(async () => {
      try {
        await deleteFoodLog(id);
      } catch (err) {
        console.error("Failed to delete food log:", err);
      } finally {
        setPendingKey(null);
        setConfirmKey(null);
      }
    });
  };

  const handleDeleteItem = (logId: string, itemIndex: number) => {
    const key = `${logId}-${itemIndex}`;
    setPendingKey(key);
    startTransition(async () => {
      try {
        await deleteFoodItem(logId, itemIndex);
      } catch (err) {
        console.error("Failed to delete food item:", err);
      } finally {
        setPendingKey(null);
        setConfirmKey(null);
      }
    });
  };

  if (logs.length === 0) {
    return (
      <div className="text-center py-12 bg-card rounded-[2.5rem] border-2 border-dashed border-border">
        <p className="text-muted-foreground font-bold mb-4">
          Nenhuma refeição registrada hoje.
        </p>
        <Link
          href="/log/food"
          className="text-red-500 font-black text-sm bg-red-500/10 px-6 py-3 rounded-2xl inline-block active:scale-95 transition-all hover:bg-red-500/20"
        >
          + Registrar Refeição
        </Link>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {logs.map((meal) => {
        const mealConfirming = confirmKey === meal.id;
        const mealPending = pendingKey === meal.id;
        return (
          <div
            key={meal.id}
            className="bg-card border border-border rounded-[2rem] overflow-hidden shadow-sm"
          >
            <div className="p-5 border-b border-border bg-muted/30 flex justify-between items-center gap-3">
              <div className="flex items-center gap-3 min-w-0">
                <div className="bg-red-500 p-2 rounded-xl text-white shrink-0">
                  <Utensils size={16} />
                </div>
                <div className="min-w-0">
                  <h3 className="font-black text-foreground text-lg truncate">
                    {meal.mealName}
                  </h3>
                  <p className="text-[10px] text-muted-foreground font-bold uppercase tracking-wider -mt-0.5">
                    P: {meal.totalProtein || 0}g • C: {meal.totalCarbs || 0}g •
                    G: {meal.totalFat || 0}g
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <div className="text-right whitespace-nowrap">
                  <span className="font-black text-foreground">
                    {meal.totalCalories}
                  </span>
                  <span className="text-xs font-bold text-muted-foreground ml-1">
                    kcal
                  </span>
                </div>
                {mealConfirming ? (
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      aria-label="Confirmar exclusão da refeição"
                      disabled={mealPending}
                      onClick={() => handleDeleteMeal(meal.id)}
                      className="p-2 rounded-xl bg-red-500/15 text-red-400"
                    >
                      {mealPending ? (
                        <Loader2 size={15} className="animate-spin" />
                      ) : (
                        <Check size={15} />
                      )}
                    </button>
                    <button
                      type="button"
                      aria-label="Cancelar exclusão"
                      disabled={mealPending}
                      onClick={() => setConfirmKey(null)}
                      className="p-2 rounded-xl bg-muted text-muted-foreground"
                    >
                      <X size={15} />
                    </button>
                  </div>
                ) : (
                  <button
                    type="button"
                    aria-label="Excluir refeição"
                    onClick={() => setConfirmKey(meal.id)}
                    className="p-2 text-muted-foreground hover:text-red-500 transition-colors"
                  >
                    <Trash2 size={17} />
                  </button>
                )}
              </div>
            </div>

            <div className="p-5 space-y-3">
              {meal.content.map((item, idx) => {
                const key = `${meal.id}-${idx}`;
                const itemConfirming = confirmKey === key;
                const itemPending = pendingKey === key;
                return (
                  <div key={idx} className="flex justify-between items-center gap-2">
                    <div className="flex-1 min-w-0">
                      <p className="font-bold text-foreground text-sm truncate">
                        {item.name}
                      </p>
                      <p className="text-[10px] text-muted-foreground font-medium uppercase tracking-wider">
                        P: {item.protein}g • C: {item.carbs}g • G: {item.fat}g •{" "}
                        {item.quantity}
                      </p>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <p className="text-xs font-black text-foreground">
                        {item.calories} kcal
                      </p>
                      {itemConfirming ? (
                        <button
                          type="button"
                          aria-label={`Confirmar exclusão de ${item.name}`}
                          disabled={itemPending}
                          onClick={() => handleDeleteItem(meal.id, idx)}
                          className="p-1.5 rounded-lg bg-red-500/15 text-red-400"
                        >
                          {itemPending ? (
                            <Loader2 size={13} className="animate-spin" />
                          ) : (
                            <Check size={13} />
                          )}
                        </button>
                      ) : (
                        <button
                          type="button"
                          aria-label={`Excluir ${item.name}`}
                          onClick={() => setConfirmKey(key)}
                          className="p-1.5 text-muted-foreground/60 hover:text-red-500 hover:bg-red-500/10 rounded-lg transition-all"
                        >
                          <X size={14} />
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        );
      })}
    </div>
  );
}
