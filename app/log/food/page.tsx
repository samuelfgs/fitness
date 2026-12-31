"use client";

import React, { useEffect, useRef, useState } from "react";
import {
  ArrowLeft,
  Calendar,
  Camera,
  Check,
  Edit2,
  Loader2,
  MessageSquare,
  Plus,
  Trash2,
  Utensils,
  Sparkles,
  X,
} from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  deleteRegisteredFood,
  getRegisteredFoods,
  parseFood,
  saveFood,
} from "@/app/actions/food";
import type { RegisteredFood } from "@/lib/db/schema";
import { Button } from "@/components/ui/Button";
import { RegisterFoodForm } from "@/components/RegisterFoodForm";
import { compressImageFile } from "@/lib/image-compress";

interface FoodItem {
  name: string;
  quantity: string;
  calories: number;
  protein: number;
  carbs: number;
  fat: number;
  baseQuantity?: number | null;
  baseCalories?: number;
  baseProtein?: number;
  baseCarbs?: number;
  baseFat?: number;
  unit?: string;
  currentAmount?: number | null;
}

interface Meal {
  mealName: string;
  items: FoodItem[];
  totalCalories: number;
  totalProtein: number;
  totalCarbs: number;
  totalFat: number;
}

interface PhotoAttachment {
  base64: string;
  mimeType: string;
  previewUrl: string;
}

function parseQuantity(str: string) {
  const numMatch = str.match(/(\d+(?:\.\d+)?)/);
  if (!numMatch) return { amount: null, unit: str };

  const amount = parseFloat(numMatch[0]);
  const unit = str.replace(numMatch[0], "").trim();
  return { amount, unit };
}

function getTodayInputValue(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, "0");
  const d = String(now.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

export default function LogFoodPage() {
  const router = useRouter();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [text, setText] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [isCompressing, setIsCompressing] = useState(false);
  const [photo, setPhoto] = useState<PhotoAttachment | null>(null);
  const [previewData, setPreviewData] = useState<{ meals: Meal[] } | null>(null);
  const [selectedDate, setSelectedDate] = useState(() => getTodayInputValue());
  const [error, setError] = useState<string | null>(null);
  const [followUp, setFollowUp] = useState("");
  const [showRegisterForm, setShowRegisterForm] = useState(false);
  const [registeredFoods, setRegisteredFoods] = useState<RegisteredFood[]>([]);
  const [isLoadingRegistered, setIsLoadingRegistered] = useState(false);
  const [editingFood, setEditingFood] = useState<RegisteredFood | null>(null);
  const [confirmDeleteRegId, setConfirmDeleteRegId] = useState<string | null>(
    null
  );

  useEffect(() => {
    return () => {
      if (photo?.previewUrl) {
        URL.revokeObjectURL(photo.previewUrl);
      }
    };
  }, [photo]);

  useEffect(() => {
    const draft = sessionStorage.getItem("draft_meal");
    const pending = sessionStorage.getItem("pending_meals");

    if (draft || pending) {
      try {
        let currentPreview: { meals: Meal[] } | null = null;

        if (draft) {
          currentPreview = JSON.parse(draft);
          sessionStorage.removeItem("draft_meal");
        }

        if (pending) {
          const newMeals = JSON.parse(pending) as Meal[];
          sessionStorage.removeItem("pending_meals");

          if (!currentPreview) {
            currentPreview = { meals: newMeals };
          } else {
            const mergedMeals = [...currentPreview.meals];
            newMeals.forEach((m: Meal) => {
              if (mergedMeals.length > 0) {
                mergedMeals[0].items = [...mergedMeals[0].items, ...m.items];
                const totals = recalculateMealTotals(mergedMeals[0].items);
                mergedMeals[0].totalCalories = totals.calories;
                mergedMeals[0].totalProtein = totals.protein;
                mergedMeals[0].totalCarbs = totals.carbs;
                mergedMeals[0].totalFat = totals.fat;
              } else {
                mergedMeals.push(m);
              }
            });
            currentPreview = { meals: mergedMeals };
          }
        }

        if (currentPreview) {
          setPreviewData(currentPreview);
          setText((prev) => prev || "Refeição em edição");
        }
      } catch (e) {
        console.error("Failed to parse meals", e);
      }
    }
  }, []);

  const recalculateMealTotals = (items: FoodItem[]) => {
    return items.reduce(
      (acc, curr) => ({
        calories: acc.calories + (curr.calories || 0),
        protein: Math.round((acc.protein + (curr.protein || 0)) * 10) / 10,
        carbs: Math.round((acc.carbs + (curr.carbs || 0)) * 10) / 10,
        fat: Math.round((acc.fat + (curr.fat || 0)) * 10) / 10,
      }),
      { calories: 0, protein: 0, carbs: 0, fat: 0 }
    );
  };

  const handlePhotoSelect = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setIsCompressing(true);
    setError(null);
    try {
      const compressed = await compressImageFile(file, 1024, 0.8);
      const previewUrl = URL.createObjectURL(compressed.file);
      setPhoto((prev) => {
        if (prev?.previewUrl) URL.revokeObjectURL(prev.previewUrl);
        return {
          base64: compressed.base64,
          mimeType: compressed.mimeType,
          previewUrl,
        };
      });
    } catch {
      setError("Não foi possível processar a foto selecionada.");
    } finally {
      setIsCompressing(false);
    }
  };

  const handleClearPhoto = () => {
    setPhoto((prev) => {
      if (prev?.previewUrl) URL.revokeObjectURL(prev.previewUrl);
      return null;
    });
    if (fileInputRef.current) fileInputRef.current.value = "";
  };

  const handleRepetir = () => {
    if (previewData) {
      sessionStorage.setItem("draft_meal", JSON.stringify(previewData));
    }
    router.push("/log/food/recent");
  };

  const updateMealName = (mealIdx: number, name: string) => {
    if (!previewData) return;
    const newMeals = [...previewData.meals];
    newMeals[mealIdx] = { ...newMeals[mealIdx], mealName: name };
    setPreviewData({ meals: newMeals });
  };

  const updateMealItem = (mealIdx: number, itemIdx: number, rawVal: string) => {
    if (!previewData) return;

    const newMeals = [...previewData.meals];
    const meal = { ...newMeals[mealIdx] };
    const items = [...meal.items];
    const item = { ...items[itemIdx] };

    if (item.baseQuantity === undefined) {
      const { amount, unit } = parseQuantity(item.quantity);
      item.baseQuantity = amount;
      item.currentAmount = amount;
      item.unit = unit;
      item.baseCalories = item.calories;
      item.baseProtein = item.protein;
      item.baseCarbs = item.carbs;
      item.baseFat = item.fat;
    }

    if (rawVal === "") {
      item.currentAmount = null;
      items[itemIdx] = item;
      meal.items = items;
      newMeals[mealIdx] = meal;
      setPreviewData({ meals: newMeals });
      return;
    }

    const newAmount = parseFloat(rawVal);
    if (item.baseQuantity && item.baseQuantity > 0 && Number.isFinite(newAmount)) {
      const ratio = Math.max(0, newAmount) / item.baseQuantity;
      item.currentAmount = newAmount;
      item.quantity = `${newAmount}${item.unit || ""}`;
      item.calories = Math.round((item.baseCalories || 0) * ratio);
      item.protein = Math.round((item.baseProtein || 0) * ratio * 10) / 10;
      item.carbs = Math.round((item.baseCarbs || 0) * ratio * 10) / 10;
      item.fat = Math.round((item.baseFat || 0) * ratio * 10) / 10;

      items[itemIdx] = item;
      meal.items = items;

      const totals = recalculateMealTotals(items);
      meal.totalCalories = totals.calories;
      meal.totalProtein = totals.protein;
      meal.totalCarbs = totals.carbs;
      meal.totalFat = totals.fat;

      newMeals[mealIdx] = meal;
      setPreviewData({ meals: newMeals });
    }
  };

  const deleteMealItem = (mealIdx: number, itemIdx: number) => {
    if (!previewData) return;

    const newMeals = [...previewData.meals];
    const meal = { ...newMeals[mealIdx] };
    meal.items = meal.items.filter((_, i) => i !== itemIdx);

    if (meal.items.length === 0) {
      newMeals.splice(mealIdx, 1);
    } else {
      const totals = recalculateMealTotals(meal.items);
      meal.totalCalories = totals.calories;
      meal.totalProtein = totals.protein;
      meal.totalCarbs = totals.carbs;
      meal.totalFat = totals.fat;
      newMeals[mealIdx] = meal;
    }

    setPreviewData(newMeals.length > 0 ? { meals: newMeals } : null);
  };

  const addRegisteredFoodToMeal = (food: RegisteredFood) => {
    const serving = food.servingSize || "1 un";
    const { amount, unit } = parseQuantity(serving);
    const newItem: FoodItem = {
      name: food.name,
      quantity: serving,
      calories: food.calories,
      protein: food.protein || 0,
      carbs: food.carbs || 0,
      fat: food.fat || 0,
      baseQuantity: amount,
      currentAmount: amount,
      unit,
      baseCalories: food.calories,
      baseProtein: food.protein || 0,
      baseCarbs: food.carbs || 0,
      baseFat: food.fat || 0,
    };

    setPreviewData((prev) => {
      const meals = prev ? [...prev.meals] : [];
      if (meals.length > 0) {
        meals[0].items = [...meals[0].items, newItem];
        const totals = recalculateMealTotals(meals[0].items);
        meals[0].totalCalories = totals.calories;
        meals[0].totalProtein = totals.protein;
        meals[0].totalCarbs = totals.carbs;
        meals[0].totalFat = totals.fat;
      } else {
        meals.push({
          mealName: "Nova Refeição",
          items: [newItem],
          totalCalories: newItem.calories,
          totalProtein: newItem.protein,
          totalCarbs: newItem.carbs,
          totalFat: newItem.fat,
        });
      }
      return { meals };
    });

    setShowRegisterForm(false);
    if (!text) setText("Adicionado de alimentos registrados");
  };

  useEffect(() => {
    if (showRegisterForm) {
      loadRegisteredFoods();
    }
  }, [showRegisterForm]);

  async function loadRegisteredFoods() {
    setIsLoadingRegistered(true);
    try {
      const foods = await getRegisteredFoods();
      setRegisteredFoods(foods);
    } catch (err) {
      console.error("Failed to load registered foods", err);
    } finally {
      setIsLoadingRegistered(false);
    }
  }

  async function handleDeleteRegistered(id: string) {
    try {
      await deleteRegisteredFood(id);
      setConfirmDeleteRegId(null);
      await loadRegisteredFoods();
    } catch {
      setError("Erro ao excluir alimento.");
    }
  }

  function handleEditFood(food: RegisteredFood) {
    setEditingFood(food);
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  async function handleAnalyze(e?: React.FormEvent) {
    if (e) e.preventDefault();
    if (!text.trim() && !photo) return;

    setIsLoading(true);
    setError(null);

    try {
      const data = await parseFood(
        text,
        [],
        photo ? { data: photo.base64, mimeType: photo.mimeType } : null
      );
      setPreviewData(data);
    } catch (err: unknown) {
      setError(
        err instanceof Error ? err.message : "Erro ao analisar sua refeição."
      );
    } finally {
      setIsLoading(false);
    }
  }

  async function handleFollowUp(e: React.FormEvent) {
    e.preventDefault();
    if (!followUp.trim()) return;

    setIsLoading(true);
    setError(null);

    try {
      const history = [
        { role: "user", content: text || "Análise de foto" },
        {
          role: "assistant",
          content: `Estado atual: ${JSON.stringify(previewData)}`,
        },
      ];
      const data = await parseFood(followUp, history);
      setPreviewData(data);
      setFollowUp("");
    } catch (err: unknown) {
      setError(
        err instanceof Error ? err.message : "Erro ao processar sua alteração."
      );
    } finally {
      setIsLoading(false);
    }
  }

  async function handleSave() {
    if (!previewData) return;

    setIsLoading(true);
    setError(null);

    try {
      await saveFood(
        previewData.meals,
        text || "Foto da refeição",
        selectedDate
      );
      router.push("/food");
    } catch (err: unknown) {
      setError(
        err instanceof Error ? err.message : "Erro ao salvar sua refeição."
      );
      setIsLoading(false);
    }
  }

  function handleDiscard() {
    setPreviewData(null);
    setError(null);
  }

  return (
    <div className="min-h-screen bg-background flex flex-col pb-12">
      <div className="px-6 py-6 flex items-center justify-between">
        <Link
          href="/log"
          aria-label="Voltar"
          className="p-2 -ml-2 text-foreground bg-muted rounded-xl hover:bg-muted/80 transition-colors"
        >
          <ArrowLeft size={24} />
        </Link>
        <h1 className="text-xl font-black text-foreground tracking-tight">
          Registro de Alimentação
        </h1>
        <div className="w-10" />
      </div>

      <div className="flex-1 px-6">
        {showRegisterForm ? (
          <div className="space-y-6">
            <RegisterFoodForm
              initialData={editingFood || undefined}
              onSuccess={() => {
                if (!editingFood) setShowRegisterForm(false);
                setEditingFood(null);
                loadRegisteredFoods();
              }}
              onCancel={() => {
                setShowRegisterForm(false);
                setEditingFood(null);
              }}
            />

            <div className="bg-card border border-border rounded-[2.5rem] p-6 space-y-4 shadow-sm">
              <div className="flex items-center justify-between px-1">
                <h3 className="text-xl font-black text-foreground tracking-tight">
                  Seus Alimentos
                </h3>
                {!isLoadingRegistered && (
                  <span className="text-xs font-bold text-muted-foreground">
                    {registeredFoods.length}
                  </span>
                )}
              </div>

              <div className="space-y-3">
                {isLoadingRegistered ? (
                  <div className="space-y-3 py-2">
                    {[1, 2, 3].map((i) => (
                      <div
                        key={i}
                        className="h-16 rounded-2xl bg-muted/60 animate-pulse"
                      />
                    ))}
                  </div>
                ) : registeredFoods.length === 0 ? (
                  <p className="text-muted-foreground text-sm px-1 font-medium italic">
                    Nenhum alimento cadastrado ainda.
                  </p>
                ) : (
                  registeredFoods.map((food) => {
                    const isConfirming = confirmDeleteRegId === food.id;
                    return (
                      <div
                        key={food.id}
                        className="bg-muted/50 rounded-2xl p-4 flex items-center justify-between gap-2"
                      >
                        <div className="space-y-1 min-w-0">
                          <div className="font-bold text-foreground truncate">
                            {food.name}
                          </div>
                          <div className="text-[10px] text-muted-foreground font-black uppercase tracking-wider">
                            {food.servingSize} • {food.calories} kcal • P:
                            {food.protein}g C:{food.carbs}g G:{food.fat}g
                          </div>
                        </div>
                        <div className="flex items-center gap-0.5 shrink-0">
                          <button
                            type="button"
                            aria-label={`Adicionar ${food.name}`}
                            onClick={() => addRegisteredFoodToMeal(food)}
                            className="p-2 text-emerald-400 hover:bg-emerald-500/10 rounded-xl transition-colors"
                            title="Adicionar à refeição"
                          >
                            <Plus size={18} />
                          </button>
                          <button
                            type="button"
                            aria-label={`Editar ${food.name}`}
                            onClick={() => handleEditFood(food)}
                            className="p-2 text-blue-400 hover:bg-blue-500/10 rounded-xl transition-colors"
                            title="Editar"
                          >
                            <Edit2 size={17} />
                          </button>
                          {isConfirming ? (
                            <button
                              type="button"
                              aria-label={`Confirmar exclusão de ${food.name}`}
                              onClick={() => handleDeleteRegistered(food.id)}
                              className="p-2 text-red-400 bg-red-500/15 rounded-xl transition-colors"
                              title="Confirmar exclusão"
                            >
                              <Check size={17} />
                            </button>
                          ) : (
                            <button
                              type="button"
                              aria-label={`Excluir ${food.name}`}
                              onClick={() => setConfirmDeleteRegId(food.id)}
                              className="p-2 text-muted-foreground hover:text-red-400 hover:bg-red-500/10 rounded-xl transition-colors"
                              title="Excluir"
                            >
                              <Trash2 size={17} />
                            </button>
                          )}
                        </div>
                      </div>
                    );
                  })
                )}
              </div>
            </div>
          </div>
        ) : !previewData ? (
          <div className="bg-card border border-border rounded-[2.5rem] p-7 space-y-5 shadow-sm">
            <div className="flex items-center justify-between">
              <div className="bg-red-500/10 w-14 h-14 rounded-2xl flex items-center justify-center text-red-500">
                <Utensils size={28} strokeWidth={2.5} />
              </div>
              <input
                ref={fileInputRef}
                type="file"
                accept="image/*"
                onChange={handlePhotoSelect}
                className="sr-only"
              />
              <button
                type="button"
                disabled={isCompressing || isLoading}
                onClick={() => fileInputRef.current?.click()}
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-2xl bg-muted hover:bg-muted/80 text-foreground font-black text-xs uppercase tracking-wider active:scale-95 transition-all"
              >
                {isCompressing ? (
                  <Loader2 size={16} className="animate-spin" />
                ) : (
                  <Camera size={16} className="text-red-500" />
                )}
                {photo ? "Trocar foto" : "Foto do prato"}
              </button>
            </div>

            <div className="space-y-1.5">
              <h2 className="text-2xl font-black text-foreground tracking-tight">
                O que você comeu?
              </h2>
              <p className="text-muted-foreground font-medium text-sm leading-relaxed">
                Descreva sua refeição, tire uma foto do prato ou combine os dois.
              </p>
            </div>

            {photo && (
              <div className="relative rounded-3xl overflow-hidden border border-border">
                <img
                  src={photo.previewUrl}
                  alt="Preview da refeição"
                  className="w-full max-h-56 object-cover"
                />
                <button
                  type="button"
                  aria-label="Remover foto"
                  onClick={handleClearPhoto}
                  className="absolute top-2.5 right-2.5 p-1.5 rounded-full bg-black/70 text-white hover:bg-black/90"
                >
                  <X size={16} />
                </button>
              </div>
            )}

            <form onSubmit={handleAnalyze} className="space-y-5">
              <textarea
                value={text}
                onChange={(e) => setText(e.target.value)}
                rows={4}
                placeholder={
                  photo
                    ? "Opcional: adicione contexto (ex.: 150g de frango, sem óleo)"
                    : "Ex: Almoço - Arroz 100g, Feijão 100g, Frango Grelhado 150g"
                }
                className="w-full bg-muted border-none rounded-3xl p-5 text-foreground font-medium placeholder:text-muted-foreground/50 focus:ring-2 focus:ring-red-500 transition-all resize-none"
                disabled={isLoading}
              />

              {error && (
                <div className="p-4 bg-red-500/10 border border-red-500/20 rounded-2xl text-red-400 text-xs font-bold leading-relaxed">
                  {error}
                </div>
              )}

              <div className="grid grid-cols-1 gap-3">
                <Button
                  type="submit"
                  loading={isLoading}
                  disabled={!text.trim() && !photo}
                  className="w-full bg-red-500 hover:bg-red-600 text-white font-black py-7 rounded-3xl shadow-lg shadow-red-500/20 active:scale-[0.98] transition-all flex items-center justify-center gap-2"
                >
                  <Sparkles size={20} />
                  ANALISAR COM IA
                </Button>

                <div className="grid grid-cols-2 gap-3">
                  <Link href="/log/food/recent" className="w-full">
                    <Button
                      type="button"
                      variant="outline"
                      className="w-full border-2 border-muted hover:bg-muted font-black py-7 rounded-3xl active:scale-[0.98] transition-all flex items-center justify-center gap-2"
                    >
                      <Utensils size={18} />
                      REPETIR
                    </Button>
                  </Link>
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => setShowRegisterForm(true)}
                    className="w-full border-2 border-muted hover:bg-muted font-black py-7 rounded-3xl active:scale-[0.98] transition-all flex items-center justify-center gap-2"
                  >
                    <Plus size={18} />
                    CADASTRAR
                  </Button>
                </div>
              </div>
            </form>
          </div>
        ) : (
          <div className="space-y-6">
            <div className="bg-card border border-border rounded-[2.5rem] p-6 shadow-sm space-y-5">
              <div className="flex items-center justify-between px-1">
                <h2 className="text-xl font-black text-foreground">
                  Confirmar Refeição
                </h2>
                <button
                  type="button"
                  aria-label="Descartar rascunho"
                  onClick={handleDiscard}
                  className="p-2.5 bg-muted rounded-2xl text-muted-foreground hover:text-foreground transition-colors"
                >
                  <X size={20} />
                </button>
              </div>

              <div className="flex items-center gap-2 px-1">
                <Calendar size={15} className="text-muted-foreground shrink-0" />
                <input
                  type="date"
                  aria-label="Data da refeição"
                  value={selectedDate}
                  onChange={(e) => setSelectedDate(e.target.value)}
                  className="flex-1 bg-muted rounded-xl px-3 py-2 text-sm font-bold text-foreground border-none focus:ring-2 focus:ring-red-500"
                />
              </div>

              <div className="space-y-4">
                {previewData.meals.map((meal, idx) => (
                  <div key={idx} className="bg-muted/50 rounded-3xl p-5 space-y-4">
                    <div className="flex justify-between items-start border-b border-border/50 pb-3 gap-2">
                      <div className="min-w-0 flex-1">
                        <input
                          type="text"
                          aria-label="Nome da refeição"
                          value={meal.mealName}
                          onChange={(e) => updateMealName(idx, e.target.value)}
                          className="w-full bg-transparent font-black text-foreground text-base border-b border-transparent focus:border-red-500 focus:outline-none pb-0.5"
                        />
                        <p className="text-xs text-muted-foreground font-bold uppercase tracking-wider mt-0.5">
                          P: {meal.totalProtein || 0}g • C: {meal.totalCarbs || 0}
                          g • G: {meal.totalFat || 0}g
                        </p>
                      </div>
                      <span className="bg-red-500/10 text-red-500 text-[10px] font-black px-3 py-1 rounded-full uppercase whitespace-nowrap">
                        {meal.totalCalories} kcal
                      </span>
                    </div>
                    <div className="space-y-4">
                      {meal.items.map((item, i) => {
                        const displayedAmount =
                          item.currentAmount !== undefined
                            ? item.currentAmount ?? ""
                            : parseQuantity(item.quantity).amount ?? "";
                        const displayedUnit =
                          item.unit ?? parseQuantity(item.quantity).unit;

                        return (
                          <div
                            key={i}
                            className="flex flex-col gap-2 border-b border-border/20 last:border-0 pb-3 last:pb-0"
                          >
                            <div className="flex justify-between items-start gap-3">
                              <div className="flex-1 min-w-0">
                                <span className="font-bold text-foreground block truncate">
                                  {item.name}
                                </span>
                                <div className="flex items-center gap-2 mt-1">
                                  <div className="flex items-center bg-background/60 rounded-xl px-3 py-1.5">
                                    <input
                                      type="number"
                                      step="any"
                                      value={displayedAmount}
                                      onChange={(e) =>
                                        updateMealItem(idx, i, e.target.value)
                                      }
                                      className="bg-transparent border-none outline-none p-0 text-sm text-foreground font-black w-14 focus:ring-0"
                                    />
                                    <span className="text-xs text-muted-foreground font-bold uppercase ml-1">
                                      {displayedUnit}
                                    </span>
                                  </div>
                                  <span className="text-xs text-red-500 font-bold">
                                    {item.calories} kcal
                                  </span>
                                </div>
                              </div>
                              <button
                                type="button"
                                aria-label={`Remover ${item.name}`}
                                onClick={() => deleteMealItem(idx, i)}
                                className="p-2 text-muted-foreground hover:text-red-500 transition-colors"
                              >
                                <Trash2 size={16} />
                              </button>
                            </div>
                            <div className="flex gap-4 px-1">
                              <div className="flex flex-col">
                                <span className="text-[10px] text-muted-foreground font-black uppercase">
                                  Prot
                                </span>
                                <span className="text-sm font-bold">
                                  {item.protein}g
                                </span>
                              </div>
                              <div className="flex flex-col">
                                <span className="text-[10px] text-muted-foreground font-black uppercase">
                                  Carbs
                                </span>
                                <span className="text-sm font-bold">
                                  {item.carbs}g
                                </span>
                              </div>
                              <div className="flex flex-col">
                                <span className="text-[10px] text-muted-foreground font-black uppercase">
                                  Gord
                                </span>
                                <span className="text-sm font-bold">
                                  {item.fat}g
                                </span>
                              </div>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                ))}
              </div>

              {error && (
                <div className="p-4 bg-red-500/10 border border-red-500/20 rounded-2xl text-red-400 text-xs font-bold">
                  {error}
                </div>
              )}

              <div className="flex flex-col gap-3">
                <form onSubmit={handleFollowUp} className="relative">
                  <input
                    type="text"
                    value={followUp}
                    onChange={(e) => setFollowUp(e.target.value)}
                    placeholder="Algo errado? Peça para ajustar..."
                    className="w-full bg-muted border-none rounded-2xl py-4 pl-5 pr-12 text-sm font-medium focus:ring-2 focus:ring-red-500"
                    disabled={isLoading}
                  />
                  <button
                    type="submit"
                    aria-label="Enviar ajuste"
                    disabled={isLoading || !followUp.trim()}
                    className="absolute right-2 top-2 p-2 bg-foreground text-background rounded-xl disabled:opacity-50"
                  >
                    <MessageSquare size={16} />
                  </button>
                </form>

                <div className="grid grid-cols-2 gap-3">
                  <Button
                    type="button"
                    variant="outline"
                    onClick={handleRepetir}
                    className="w-full border-2 border-muted hover:bg-muted font-black py-6 rounded-2xl active:scale-[0.98] transition-all flex items-center justify-center gap-2"
                  >
                    <Utensils size={16} />
                    REPETIR
                  </Button>
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => setShowRegisterForm(true)}
                    className="w-full border-2 border-muted hover:bg-muted font-black py-6 rounded-2xl active:scale-[0.98] transition-all flex items-center justify-center gap-2"
                  >
                    <Plus size={16} />
                    CADASTRAR
                  </Button>
                </div>

                <Button
                  onClick={handleSave}
                  loading={isLoading}
                  className="w-full bg-green-500 hover:bg-green-600 text-white font-black py-7 rounded-3xl shadow-lg shadow-green-500/20 active:scale-[0.98] transition-all flex items-center justify-center gap-2"
                >
                  <Check size={20} />
                  SALVAR REGISTRO
                </Button>
              </div>
            </div>
          </div>
        )}

        <div className="mt-6 bg-muted/30 rounded-[2rem] p-5 border border-dashed border-border">
          <h3 className="text-xs font-black text-muted-foreground uppercase tracking-widest mb-1.5 flex items-center gap-2">
            <Sparkles size={12} className="text-red-500" />
            Como funciona?
          </h3>
          <p className="text-[11px] text-muted-foreground font-medium leading-relaxed">
            Envie texto e/ou foto do prato. A IA estima porções e macros usando
            seus alimentos cadastrados como referência prioritária.
          </p>
        </div>
      </div>
    </div>
  );
}
