"use client";

import React, { useMemo, useState } from "react";
import {
  ArrowLeft,
  Check,
  Loader2,
  Minus,
  Plus,
  Search,
  SlidersHorizontal,
  Sparkles,
  Utensils,
} from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useQuery } from "@tanstack/react-query";
import {
  getRecentFoodItems,
  getRegisteredFoods,
  saveFood,
} from "@/app/actions/food";
import type { RegisteredFood } from "@/lib/db/schema";
import type { FoodItemData } from "@/lib/types";
import { Button } from "@/components/ui/Button";

interface FoodItem extends FoodItemData {
  id?: string;
  servingSize?: string | null;
  baseQuantity?: number | null;
  baseCalories?: number;
  baseProtein?: number;
  baseCarbs?: number;
  baseFat?: number;
  unit?: string;
  currentAmount?: number | null;
  isRegistered?: boolean;
}

const MEAL_PRESETS = [
  "Café da Manhã",
  "Almoço",
  "Lanche",
  "Jantar",
  "Ceia",
];

function inferMealNameByHour(): string {
  const hour = new Date().getHours();
  if (hour >= 5 && hour < 11) return "Café da Manhã";
  if (hour >= 11 && hour < 15) return "Almoço";
  if (hour >= 15 && hour < 18) return "Lanche";
  if (hour >= 18 && hour < 22) return "Jantar";
  return "Ceia";
}

function parseQuantity(str: string) {
  const numMatch = str.match(/(\d+(?:\.\d+)?)/);
  if (!numMatch) return { amount: null, unit: str };

  const amount = parseFloat(numMatch[0]);
  const unit = str.replace(numMatch[0], "").trim();
  return { amount, unit };
}

export default function RecentFoodItemsPage() {
  const router = useRouter();
  const [step, setStep] = useState<1 | 2>(1);
  const [selectedItems, setSelectedItems] = useState<FoodItem[]>([]);
  const [mealTitle, setMealTitle] = useState(() => inferMealNameByHour());
  const [search, setSearch] = useState("");
  const [isSaving, setIsSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [isAppending] = useState(() => {
    if (typeof window === "undefined") return false;
    return Boolean(sessionStorage.getItem("draft_meal"));
  });

  const { data: recentItems, isLoading: loadingRecent } = useQuery({
    queryKey: ["recentFoodItems"],
    queryFn: () => getRecentFoodItems(50),
  });

  const { data: registeredItems, isLoading: loadingRegistered } = useQuery({
    queryKey: ["registeredFoods"],
    queryFn: () => getRegisteredFoods(),
  });

  const isLoading = loadingRecent || loadingRegistered;

  const filteredItems = useMemo(() => {
    const dedupedMap = new Map<string, FoodItem>();

    if (recentItems) {
      recentItems.forEach((item: FoodItemData) => {
        dedupedMap.set(item.name.toLowerCase(), item);
      });
    }

    if (registeredItems) {
      registeredItems.forEach((item: RegisteredFood) => {
        const normalizedItem: FoodItem = {
          id: item.id,
          name: item.name,
          quantity: item.servingSize || "1 un",
          servingSize: item.servingSize,
          calories: item.calories,
          protein: item.protein || 0,
          carbs: item.carbs || 0,
          fat: item.fat || 0,
          isRegistered: true,
        };
        dedupedMap.set(item.name.toLowerCase(), normalizedItem);
      });
    }

    const allItems = Array.from(dedupedMap.values());

    if (!search.trim()) return allItems;
    const s = search.toLowerCase();
    return allItems.filter(
      (item: FoodItem) =>
        item.name.toLowerCase().includes(s) ||
        item.quantity.toLowerCase().includes(s)
    );
  }, [recentItems, registeredItems, search]);

  const toggleItem = (item: FoodItem) => {
    const isSelected = selectedItems.some((i) => i.name === item.name);
    if (isSelected) {
      setSelectedItems(selectedItems.filter((i) => i.name !== item.name));
    } else {
      const { amount, unit } = parseQuantity(item.quantity);
      setSelectedItems([
        ...selectedItems,
        {
          ...item,
          baseQuantity: amount,
          currentAmount: amount,
          unit,
          baseCalories: item.calories,
          baseProtein: item.protein,
          baseCarbs: item.carbs,
          baseFat: item.fat,
        },
      ]);
    }
  };

  const updateItem = (index: number, rawVal: string) => {
    const newItems = [...selectedItems];
    const item = { ...newItems[index] };

    if (rawVal === "") {
      item.currentAmount = null;
      newItems[index] = item;
      setSelectedItems(newItems);
      return;
    }

    const newAmount = parseFloat(rawVal);
    if (item.baseQuantity && item.baseQuantity > 0 && Number.isFinite(newAmount)) {
      const ratio = Math.max(0, newAmount) / item.baseQuantity;
      newItems[index] = {
        ...item,
        currentAmount: newAmount,
        quantity: `${newAmount}${item.unit || ""}`,
        calories: Math.round((item.baseCalories || 0) * ratio),
        protein: Math.round((item.baseProtein || 0) * ratio * 10) / 10,
        carbs: Math.round((item.baseCarbs || 0) * ratio * 10) / 10,
        fat: Math.round((item.baseFat || 0) * ratio * 10) / 10,
      };
      setSelectedItems(newItems);
    }
  };

  const totals = useMemo(() => {
    return selectedItems.reduce(
      (acc, curr) => ({
        calories: acc.calories + (curr.calories || 0),
        protein: Math.round((acc.protein + (curr.protein || 0)) * 10) / 10,
        carbs: Math.round((acc.carbs + (curr.carbs || 0)) * 10) / 10,
        fat: Math.round((acc.fat + (curr.fat || 0)) * 10) / 10,
      }),
      { calories: 0, protein: 0, carbs: 0, fat: 0 }
    );
  }, [selectedItems]);

  const handleDirectSave = async () => {
    if (selectedItems.length === 0) return;

    const meal = {
      mealName: mealTitle.trim() || inferMealNameByHour(),
      items: selectedItems.map((i) => ({
        name: i.name,
        quantity: i.quantity,
        calories: i.calories,
        protein: i.protein,
        carbs: i.carbs,
        fat: i.fat,
      })),
      totalCalories: totals.calories,
      totalProtein: totals.protein,
      totalCarbs: totals.carbs,
      totalFat: totals.fat,
    };

    if (isAppending) {
      sessionStorage.setItem("pending_meals", JSON.stringify([meal]));
      router.push("/log/food");
      return;
    }

    setIsSaving(true);
    setSaveError(null);
    try {
      const rawText = selectedItems
        .map((i) => `${i.name} ${i.quantity}`)
        .join(", ");
      await saveFood([meal], rawText);
      router.push("/food");
    } catch (err: unknown) {
      setSaveError(
        err instanceof Error ? err.message : "Erro ao salvar refeição."
      );
      setIsSaving(false);
    }
  };

  if (step === 2) {
    return (
      <div className="min-h-screen bg-background flex flex-col pb-44">
        <div className="px-6 py-6 flex items-center justify-between">
          <button
            type="button"
            aria-label="Voltar"
            onClick={() => setStep(1)}
            className="p-2 -ml-2 text-foreground bg-muted rounded-xl hover:bg-muted/80 transition-colors"
          >
            <ArrowLeft size={24} />
          </button>
          <h1 className="text-xl font-black text-foreground tracking-tight">
            Ajustar Porções
          </h1>
          <div className="w-10" />
        </div>

        <div className="flex-1 px-6 space-y-6">
          <div className="bg-card border-2 border-border rounded-[2.5rem] p-6 shadow-sm space-y-5">
            <div className="space-y-3">
              <label className="text-xs font-black text-muted-foreground uppercase px-1">
                Nome da refeição
              </label>
              <div className="flex flex-wrap gap-1.5">
                {MEAL_PRESETS.map((preset) => (
                  <button
                    key={preset}
                    type="button"
                    onClick={() => setMealTitle(preset)}
                    className={`px-3 py-1.5 rounded-xl text-xs font-black transition-all ${
                      mealTitle === preset
                        ? "bg-red-500 text-white"
                        : "bg-muted text-muted-foreground"
                    }`}
                  >
                    {preset}
                  </button>
                ))}
              </div>
              <input
                type="text"
                value={mealTitle}
                onChange={(e) => setMealTitle(e.target.value)}
                placeholder="Ex: Almoço de Domingo"
                className="w-full bg-muted border-none rounded-2xl py-4 px-5 text-base font-bold focus:ring-2 focus:ring-red-500 outline-none"
              />
            </div>

            <div className="space-y-3">
              <h3 className="text-xs font-black text-muted-foreground uppercase px-1">
                Itens Selecionados
              </h3>
              <div className="bg-muted/50 rounded-3xl p-4 space-y-3">
                {selectedItems.map((item, i) => (
                  <div
                    key={i}
                    className="flex flex-col gap-2 border-b border-border/30 last:border-0 pb-3 last:pb-0"
                  >
                    <div className="flex justify-between items-center gap-3 text-sm">
                      <div className="flex-1 min-w-0">
                        <span className="font-bold text-foreground block truncate">
                          {item.name}
                        </span>
                        <div className="flex items-center gap-2 mt-1">
                          <div className="flex items-center bg-background/60 rounded-xl px-3 py-1.5 w-fit">
                            <input
                              type="number"
                              step="any"
                              value={item.currentAmount ?? ""}
                              onChange={(e) => updateItem(i, e.target.value)}
                              className="bg-transparent border-none outline-none p-0 text-sm text-foreground font-black w-16 focus:ring-0"
                            />
                            <span className="text-[10px] text-muted-foreground font-bold uppercase ml-1">
                              {item.unit}
                            </span>
                          </div>
                        </div>
                      </div>
                      <div className="flex items-center gap-1.5 bg-muted/40 rounded-xl px-3 py-2">
                        <span className="text-sm text-red-500 font-black">
                          {item.calories}
                        </span>
                        <span className="text-[10px] text-red-500 font-black uppercase">
                          kcal
                        </span>
                      </div>
                    </div>
                    <div className="flex gap-4 px-1">
                      <span className="text-[10px] text-muted-foreground font-bold">
                        P: {item.protein}g
                      </span>
                      <span className="text-[10px] text-muted-foreground font-bold">
                        C: {item.carbs}g
                      </span>
                      <span className="text-[10px] text-muted-foreground font-bold">
                        G: {item.fat}g
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-4 gap-2 pt-1">
              <div className="bg-muted/50 rounded-2xl p-3 text-center">
                <span className="block text-[10px] text-muted-foreground font-bold uppercase">
                  Kcal
                </span>
                <span className="font-black text-sm">{totals.calories}</span>
              </div>
              <div className="bg-muted/50 rounded-2xl p-3 text-center">
                <span className="block text-[10px] text-muted-foreground font-bold uppercase">
                  Prot
                </span>
                <span className="font-black text-sm">{totals.protein}g</span>
              </div>
              <div className="bg-muted/50 rounded-2xl p-3 text-center">
                <span className="block text-[10px] text-muted-foreground font-bold uppercase">
                  Carbs
                </span>
                <span className="font-black text-sm">{totals.carbs}g</span>
              </div>
              <div className="bg-muted/50 rounded-2xl p-3 text-center">
                <span className="block text-[10px] text-muted-foreground font-bold uppercase">
                  Gord
                </span>
                <span className="font-black text-sm">{totals.fat}g</span>
              </div>
            </div>

            {saveError && (
              <div className="p-3 bg-red-500/10 border border-red-500/20 rounded-xl text-red-400 text-xs font-bold">
                {saveError}
              </div>
            )}
          </div>
        </div>

        <div className="fixed bottom-0 left-0 right-0 max-w-md mx-auto p-6 bg-background/90 backdrop-blur-lg border-t border-border z-50 pb-[calc(1.5rem+env(safe-area-inset-bottom))]">
          <Button
            onClick={handleDirectSave}
            loading={isSaving}
            disabled={!mealTitle.trim()}
            className="w-full bg-green-500 hover:bg-green-600 text-white font-black py-7 rounded-3xl shadow-lg shadow-green-500/20 active:scale-[0.98] transition-all flex items-center justify-center gap-2"
          >
            <Check size={20} />
            SALVAR REFEIÇÃO
          </Button>
        </div>
      </div>
    );
  }

  return (
    <div
      className={`min-h-screen bg-background flex flex-col ${
        selectedItems.length > 0 ? "pb-64" : "pb-16"
      }`}
    >
      <div className="px-6 py-6 flex items-center justify-between">
        <Link
          href="/log/food"
          aria-label="Voltar"
          className="p-2 -ml-2 text-foreground bg-muted rounded-xl hover:bg-muted/80 transition-colors"
        >
          <ArrowLeft size={24} />
        </Link>
        <h1 className="text-xl font-black text-foreground tracking-tight">
          Itens Recentes
        </h1>
        <div className="w-10" />
      </div>

      <div className="px-6 mb-5">
        <div className="relative">
          <Search
            className="absolute left-4 top-1/2 -translate-y-1/2 text-muted-foreground"
            size={18}
          />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Buscar nos seus itens..."
            className="w-full bg-muted border-none rounded-2xl py-4 pl-12 pr-6 text-sm font-medium focus:ring-2 focus:ring-red-500 outline-none"
          />
        </div>
      </div>

      <div className="flex-1 px-6 space-y-3">
        {isLoading ? (
          <div className="flex flex-col items-center justify-center py-20 space-y-4">
            <Loader2 className="animate-spin text-red-500" size={40} />
            <p className="text-muted-foreground font-bold">
              Buscando seus itens...
            </p>
          </div>
        ) : filteredItems.length > 0 ? (
          <div className="grid grid-cols-1 gap-2.5">
            {filteredItems.map((item, idx) => {
              const isSelected = selectedItems.some(
                (i) => i.name === item.name
              );
              return (
                <button
                  key={idx}
                  type="button"
                  onClick={() => toggleItem(item)}
                  className={`w-full text-left bg-card border-2 rounded-3xl p-4 transition-all active:scale-[0.98] flex items-center justify-between gap-3 ${
                    isSelected
                      ? "border-red-500 bg-red-500/5"
                      : "border-border hover:border-muted-foreground/30"
                  }`}
                >
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2">
                      <h3 className="font-bold text-foreground truncate">
                        {item.name}
                      </h3>
                      {item.isRegistered && (
                        <Sparkles
                          size={12}
                          className="text-red-500 fill-red-500 shrink-0"
                        />
                      )}
                    </div>
                    <div className="flex items-center gap-3 mt-1">
                      <span className="text-xs text-muted-foreground font-medium uppercase">
                        {item.quantity}
                      </span>
                      <span className="text-xs text-red-500 font-bold">
                        {item.calories} kcal
                      </span>
                    </div>
                  </div>
                  <div
                    className={`p-2 rounded-xl transition-colors shrink-0 ${
                      isSelected
                        ? "bg-red-500 text-white"
                        : "bg-muted text-muted-foreground"
                    }`}
                  >
                    {isSelected ? <Minus size={18} /> : <Plus size={18} />}
                  </div>
                </button>
              );
            })}
          </div>
        ) : (
          <div className="bg-muted/30 rounded-[2.5rem] p-12 text-center space-y-4 border-2 border-dashed border-border">
            <div className="bg-muted w-16 h-16 rounded-2xl flex items-center justify-center text-muted-foreground mx-auto">
              <Utensils size={32} />
            </div>
            <div>
              <h3 className="font-black text-foreground">
                Nenhum item encontrado
              </h3>
              <p className="text-sm text-muted-foreground font-medium mt-1">
                Itens de refeições registradas aparecerão aqui.
              </p>
            </div>
          </div>
        )}
      </div>

      {selectedItems.length > 0 && (
        <div className="fixed bottom-0 left-0 right-0 max-w-md mx-auto p-5 bg-background/95 backdrop-blur-lg border-t border-border z-50 space-y-3 pb-[calc(1.25rem+env(safe-area-inset-bottom))]">
          {!isAppending && (
            <div className="flex gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
              {MEAL_PRESETS.map((preset) => (
                <button
                  key={preset}
                  type="button"
                  onClick={() => setMealTitle(preset)}
                  className={`px-3 py-1.5 rounded-xl text-[11px] font-black whitespace-nowrap transition-all ${
                    mealTitle === preset
                      ? "bg-red-500 text-white"
                      : "bg-muted text-muted-foreground"
                  }`}
                >
                  {preset}
                </button>
              ))}
            </div>
          )}

          <div className="flex items-center justify-between px-1">
            <span className="text-sm font-black text-foreground">
              {selectedItems.length}{" "}
              {selectedItems.length === 1 ? "item" : "itens"}
            </span>
            <span className="text-sm font-black text-red-500">
              {totals.calories} kcal
            </span>
          </div>

          {saveError && (
            <p className="text-xs text-red-400 font-bold px-1">{saveError}</p>
          )}

          <div className="grid grid-cols-3 gap-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => setStep(2)}
              className="border-2 border-muted font-black py-6 rounded-2xl flex items-center justify-center gap-1.5"
            >
              <SlidersHorizontal size={16} />
              Ajustar
            </Button>
            <Button
              type="button"
              loading={isSaving}
              onClick={handleDirectSave}
              className="col-span-2 bg-green-500 hover:bg-green-600 text-white font-black py-6 rounded-2xl shadow-lg shadow-green-500/20 flex items-center justify-center gap-2"
            >
              <Check size={18} />
              {isAppending ? "ADICIONAR" : "SALVAR DIRETO"}
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}
