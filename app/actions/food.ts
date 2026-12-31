"use server";

import { db } from "@/lib/db";
import { foodLogs, registeredFoods, type RegisteredFood } from "@/lib/db/schema";
import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { GoogleGenAI, Type, type Schema, type Part } from "@google/genai";
import { z } from "zod";
import { eq, and, gte, lte, desc } from "drizzle-orm";
import { cookies } from "next/headers";
import {
  addDaysToDateKey,
  formatDateKey,
  getDayOfWeekFromKey,
  getDayRange,
  getTodayRange,
  getValidTimezone,
  localDateTimeToUTC,
} from "@/lib/utils";
import { GEMINI_MODEL_ID, GEMINI_VISION_MODEL_ID } from "@/lib/constants";
import { getProfile } from "./profile";
import type { FoodItemData, ParsedMealData } from "@/lib/types";

const apiKey = process.env.GEMINI_API_KEY;
const ai = apiKey ? new GoogleGenAI({ apiKey }) : null;

const TEXT_MODELS = [
  GEMINI_MODEL_ID,
  GEMINI_VISION_MODEL_ID,
  "gemini-flash-latest",
];

const VISION_MODELS = [
  GEMINI_VISION_MODEL_ID,
  GEMINI_MODEL_ID,
  "gemini-flash-latest",
];

const FoodItemSchema = z.object({
  name: z.string(),
  quantity: z.string(),
  calories: z.number(),
  protein: z.number(),
  carbs: z.number(),
  fat: z.number(),
});

const ParsedMealSchema = z.object({
  mealName: z.string(),
  items: z.array(FoodItemSchema),
  totalCalories: z.number(),
  totalProtein: z.number(),
  totalCarbs: z.number(),
  totalFat: z.number(),
});

const ParsedMealsResponseSchema = z.object({
  meals: z.array(ParsedMealSchema),
});

const MEALS_RESPONSE_SCHEMA: Schema = {
  type: Type.OBJECT,
  properties: {
    meals: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          mealName: { type: Type.STRING },
          items: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                name: { type: Type.STRING },
                quantity: { type: Type.STRING },
                calories: { type: Type.NUMBER },
                protein: { type: Type.NUMBER },
                carbs: { type: Type.NUMBER },
                fat: { type: Type.NUMBER },
              },
              required: ["name", "quantity", "calories", "protein", "carbs", "fat"],
            },
          },
          totalCalories: { type: Type.NUMBER },
          totalProtein: { type: Type.NUMBER },
          totalCarbs: { type: Type.NUMBER },
          totalFat: { type: Type.NUMBER },
        },
        required: [
          "mealName",
          "items",
          "totalCalories",
          "totalProtein",
          "totalCarbs",
          "totalFat",
        ],
      },
    },
  },
  required: ["meals"],
};

function isRetriableAiError(error: unknown): boolean {
  const msg = error instanceof Error ? error.message : String(error);
  return (
    msg.includes("429") ||
    msg.includes("RESOURCE_EXHAUSTED") ||
    msg.includes("503") ||
    msg.includes("UNAVAILABLE") ||
    msg.includes("404") ||
    msg.includes("NOT_FOUND") ||
    msg.includes("timeout") ||
    msg.includes("DEADLINE_EXCEEDED")
  );
}

export async function parseFood(
  rawText: string,
  history: { role: string; content: string }[] = [],
  image?: { data: string; mimeType: string } | null
): Promise<{ meals: ParsedMealData[] }> {
  if (!ai) {
    throw new Error("Gemini API key is not configured");
  }

  const trimmedText = rawText.trim();
  if (!trimmedText && !image?.data) {
    throw new Error("Informe o que você comeu ou envie uma foto.");
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  let registeredFoodsData: RegisteredFood[] = [];
  if (user) {
    registeredFoodsData = await db
      .select()
      .from(registeredFoods)
      .where(eq(registeredFoods.userId, user.id));
  }

  const referenceData = registeredFoodsData
    .map(
      (f) =>
        `- ${f.name}: Serving ${f.servingSize}, Kcal ${f.calories}, Carbs ${f.carbs}, Protein ${f.protein}, Fat ${f.fat}`
    )
    .join("\n");

  const systemInstruction = `Você é um assistente de nutrição brasileiro. Analise a descrição de texto e/ou a foto da refeição e extraia as refeições, itens, porções estimadas, calorias e macros (proteína, carboidratos, gordura em gramas).

Regras:
1. Converta nomes para "Title Case" em Português (PT-BR), corrigindo erros de digitação (ex.: "frango grelhad" -> "Frango Grelhado").
2. Se houver foto da refeição, identifique todos os alimentos visíveis e estime porções realistas em gramas ou unidades.
3. Priorize os valores da tabela de alimentos cadastrados pelo usuário quando corresponderem exatamente ou de forma muito próxima.
4. Se houver histórico de conversa, trate a nova mensagem como ajuste, adição ou correção do estado anterior, mantendo os demais itens.
5. Separe em múltiplas refeições se mais de uma for mencionada.
6. Garanta que totalCalories, totalProtein, totalCarbs e totalFat sejam a soma exata dos itens (valores arredondados para inteiros em kcal e até 1 casa decimal nos macros).`;

  const userPromptParts: Part[] = [];
  if (image?.data) {
    userPromptParts.push({
      inlineData: {
        data: image.data,
        mimeType: image.mimeType || "image/jpeg",
      },
    });
  }

  const textBody = [
    trimmedText
      ? `Descrição do usuário: "${trimmedText}"`
      : "Analise a foto do prato e estime todos os alimentos e porções.",
    history.length > 0
      ? `Histórico da conversa:\n${history.map((h) => `${h.role}: ${h.content}`).join("\n")}`
      : "",
    `Alimentos cadastrados (use como referência prioritária):\n${referenceData || "Nenhum cadastrado."}`,
  ]
    .filter(Boolean)
    .join("\n\n");

  userPromptParts.push({ text: textBody });

  const modelsToTry = image?.data ? VISION_MODELS : TEXT_MODELS;
  let lastError: unknown = null;

  for (const modelName of modelsToTry) {
    try {
      const response = await ai.models.generateContent({
        model: modelName,
        contents: [{ role: "user", parts: userPromptParts }],
        config: {
          systemInstruction,
          responseMimeType: "application/json",
          responseSchema: MEALS_RESPONSE_SCHEMA,
          temperature: 0.2,
        },
      });

      const responseText = response.text;
      if (!responseText) {
        throw new Error("Resposta vazia da IA.");
      }

      const parsed = ParsedMealsResponseSchema.parse(JSON.parse(responseText));
      return parsed;
    } catch (error: unknown) {
      lastError = error;
      if (isRetriableAiError(error)) {
        console.warn(`Modelo ${modelName} indisponível, tentando próximo...`);
        continue;
      }
      throw error;
    }
  }

  const errMsg = lastError instanceof Error ? lastError.message : "";
  if (errMsg.includes("429") || errMsg.includes("RESOURCE_EXHAUSTED")) {
    throw new Error(
      "O limite de uso da IA foi atingido nos modelos disponíveis. Tente novamente em instantes."
    );
  }

  throw lastError instanceof Error
    ? lastError
    : new Error("Erro ao processar sua refeição.");
}

export async function saveFood(
  meals: ParsedMealData[],
  rawText: string,
  dateKey?: string
) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    throw new Error("Unauthorized");
  }

  const cookieStore = await cookies();
  const timezone = getValidTimezone(cookieStore.get("user-timezone")?.value);
  const todayKey = formatDateKey(new Date(), timezone);
  const targetKey =
    dateKey && /^\d{4}-\d{2}-\d{2}$/.test(dateKey) ? dateKey : todayKey;
  const { start, end } = getDayRange(targetKey, timezone);
  const insertDate =
    targetKey === todayKey
      ? new Date()
      : localDateTimeToUTC(targetKey, "12:00", timezone);

  try {
    for (const meal of meals) {
      const mealName = meal.mealName.trim() || "Refeição";
      const [existingMeal] = await db
        .select()
        .from(foodLogs)
        .where(
          and(
            eq(foodLogs.userId, user.id),
            eq(foodLogs.mealName, mealName),
            gte(foodLogs.date, start),
            lte(foodLogs.date, end)
          )
        )
        .limit(1);

      if (existingMeal) {
        const oldContent = (existingMeal.content as FoodItemData[]) || [];
        const newContent = [...oldContent, ...meal.items];

        await db
          .update(foodLogs)
          .set({
            content: newContent,
            totalCalories:
              existingMeal.totalCalories + Math.round(meal.totalCalories || 0),
            totalProtein:
              (existingMeal.totalProtein || 0) +
              Math.round(meal.totalProtein || 0),
            totalCarbs:
              (existingMeal.totalCarbs || 0) + Math.round(meal.totalCarbs || 0),
            totalFat:
              (existingMeal.totalFat || 0) + Math.round(meal.totalFat || 0),
            rawText: existingMeal.rawText
              ? `${existingMeal.rawText}\n${rawText}`
              : rawText,
          })
          .where(
            and(eq(foodLogs.id, existingMeal.id), eq(foodLogs.userId, user.id))
          );
      } else {
        await db.insert(foodLogs).values({
          userId: user.id,
          mealName,
          rawText,
          content: meal.items,
          totalCalories: Math.round(meal.totalCalories || 0),
          totalProtein: Math.round(meal.totalProtein || 0),
          totalCarbs: Math.round(meal.totalCarbs || 0),
          totalFat: Math.round(meal.totalFat || 0),
          date: insertDate,
        });
      }
    }

    revalidatePath("/dashboard");
    revalidatePath("/food");
    revalidatePath("/calendar");
    revalidatePath("/stats");
    return { success: true };
  } catch (error: unknown) {
    console.error("Error in saveFood:", error);
    throw new Error("Erro ao salvar no banco de dados.");
  }
}

export async function getFoodLogs(date?: Date | string) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) throw new Error("Unauthorized");

  const cookieStore = await cookies();
  const timezone = getValidTimezone(cookieStore.get("user-timezone")?.value);
  const { start, end } = date
    ? getDayRange(date, timezone)
    : getTodayRange(timezone);

  return await db
    .select()
    .from(foodLogs)
    .where(
      and(
        eq(foodLogs.userId, user.id),
        gte(foodLogs.date, start),
        lte(foodLogs.date, end)
      )
    )
    .orderBy(desc(foodLogs.date));
}

export async function deleteFoodLog(id: string) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) throw new Error("Unauthorized");

  try {
    await db
      .delete(foodLogs)
      .where(and(eq(foodLogs.id, id), eq(foodLogs.userId, user.id)));
    revalidatePath("/dashboard");
    revalidatePath("/food");
    revalidatePath("/calendar");
    revalidatePath("/stats");
    return { success: true };
  } catch (error) {
    console.error("Error in deleteFoodLog:", error);
    throw new Error("Erro ao excluir registro.");
  }
}

export async function deleteFoodItem(logId: string, itemIndex: number) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) throw new Error("Unauthorized");

  try {
    const [log] = await db
      .select()
      .from(foodLogs)
      .where(and(eq(foodLogs.id, logId), eq(foodLogs.userId, user.id)))
      .limit(1);

    if (!log) throw new Error("Registro não encontrado.");

    const content = (log.content as FoodItemData[]) || [];
    if (content.length <= 1) {
      return await deleteFoodLog(logId);
    }

    const itemToDelete = content[itemIndex];
    const newContent = content.filter((_, i) => i !== itemIndex);

    const newTotalCalories = log.totalCalories - (itemToDelete.calories || 0);
    const newTotalProtein =
      (log.totalProtein || 0) - (itemToDelete.protein || 0);
    const newTotalCarbs = (log.totalCarbs || 0) - (itemToDelete.carbs || 0);
    const newTotalFat = (log.totalFat || 0) - (itemToDelete.fat || 0);

    await db
      .update(foodLogs)
      .set({
        content: newContent,
        totalCalories: Math.max(0, Math.round(newTotalCalories)),
        totalProtein: Math.max(0, Math.round(newTotalProtein)),
        totalCarbs: Math.max(0, Math.round(newTotalCarbs)),
        totalFat: Math.max(0, Math.round(newTotalFat)),
      })
      .where(and(eq(foodLogs.id, logId), eq(foodLogs.userId, user.id)));

    revalidatePath("/dashboard");
    revalidatePath("/food");
    revalidatePath("/calendar");
    revalidatePath("/stats");
    return { success: true };
  } catch (error) {
    console.error("Error in deleteFoodItem:", error);
    throw new Error("Erro ao excluir item.");
  }
}

export async function getRecentFoodItems(
  limit: number = 40
): Promise<FoodItemData[]> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) throw new Error("Unauthorized");

  const logs = await db
    .select()
    .from(foodLogs)
    .where(eq(foodLogs.userId, user.id))
    .orderBy(desc(foodLogs.date))
    .limit(100);

  const itemCounts = new Map<string, { item: FoodItemData; score: number }>();
  const now = new Date();

  for (const log of logs) {
    const items = (log.content as FoodItemData[]) || [];
    const logDate = new Date(log.date);
    const diffDays = Math.max(
      0,
      Math.floor((now.getTime() - logDate.getTime()) / (1000 * 60 * 60 * 24))
    );
    const weight = 1 / (diffDays + 1);

    for (const item of items) {
      const key = `${item.name}-${item.quantity}`.toLowerCase();
      const existing = itemCounts.get(key);
      if (existing) {
        existing.score += weight;
      } else {
        itemCounts.set(key, { item, score: weight });
      }
    }
  }

  return Array.from(itemCounts.values())
    .sort((a, b) => b.score - a.score)
    .slice(0, limit)
    .map((entry) => entry.item);
}

export async function getRecentMeals(limit: number = 20) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) throw new Error("Unauthorized");

  const logs = await db
    .select()
    .from(foodLogs)
    .where(eq(foodLogs.userId, user.id))
    .orderBy(desc(foodLogs.date))
    .limit(limit * 5);

  const uniqueMeals: Array<{
    id: string;
    mealName: string;
    items: FoodItemData[];
    totalCalories: number;
    totalProtein: number | null;
    totalCarbs: number | null;
    totalFat: number | null;
  }> = [];
  const seen = new Set<string>();

  for (const log of logs) {
    const contentStr = JSON.stringify(log.content);
    const key = `${log.mealName}-${contentStr}`;

    if (!seen.has(key)) {
      seen.add(key);
      uniqueMeals.push({
        id: log.id,
        mealName: log.mealName,
        items: (log.content as FoodItemData[]) || [],
        totalCalories: log.totalCalories,
        totalProtein: log.totalProtein,
        totalCarbs: log.totalCarbs,
        totalFat: log.totalFat,
      });
    }

    if (uniqueMeals.length >= limit) break;
  }

  return uniqueMeals;
}

export async function registerFood(formData: {
  id?: string;
  name: string;
  servingSize: string;
  calories: number;
  protein?: number;
  carbs?: number;
  fat?: number;
}) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) throw new Error("Unauthorized");

  try {
    if (formData.id) {
      await db
        .update(registeredFoods)
        .set({
          name: formData.name,
          servingSize: formData.servingSize,
          calories: Math.round(formData.calories),
          protein: formData.protein ? Math.round(formData.protein) : 0,
          carbs: formData.carbs ? Math.round(formData.carbs) : 0,
          fat: formData.fat ? Math.round(formData.fat) : 0,
          updatedAt: new Date(),
        })
        .where(
          and(
            eq(registeredFoods.id, formData.id),
            eq(registeredFoods.userId, user.id)
          )
        );
    } else {
      await db.insert(registeredFoods).values({
        userId: user.id,
        name: formData.name,
        servingSize: formData.servingSize,
        calories: Math.round(formData.calories),
        protein: formData.protein ? Math.round(formData.protein) : 0,
        carbs: formData.carbs ? Math.round(formData.carbs) : 0,
        fat: formData.fat ? Math.round(formData.fat) : 0,
      });
    }

    revalidatePath("/log/food");
    revalidatePath("/log/food/recent");
    return { success: true };
  } catch (error: unknown) {
    console.error("Error in registerFood:", error);
    throw new Error("Erro ao registrar alimento.");
  }
}

export async function getRegisteredFoods() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) throw new Error("Unauthorized");

  return await db
    .select()
    .from(registeredFoods)
    .where(eq(registeredFoods.userId, user.id))
    .orderBy(desc(registeredFoods.createdAt));
}

export async function deleteRegisteredFood(id: string) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) throw new Error("Unauthorized");

  try {
    await db
      .delete(registeredFoods)
      .where(
        and(eq(registeredFoods.id, id), eq(registeredFoods.userId, user.id))
      );
    revalidatePath("/log/food");
    revalidatePath("/log/food/recent");
    return { success: true };
  } catch (error) {
    console.error("Error in deleteRegisteredFood:", error);
    throw new Error("Erro ao excluir alimento registrado.");
  }
}

export async function getWeeklyFoodStats() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) throw new Error("Unauthorized");

  const profile = await getProfile();
  const kcalGoal = profile?.kcalGoal || 2000;

  const cookieStore = await cookies();
  const timezone = getValidTimezone(cookieStore.get("user-timezone")?.value);
  const todayStr = formatDateKey(new Date(), timezone);
  const currentDay = getDayOfWeekFromKey(todayStr); // 0=Sun..6=Sat
  const diffToMonday = currentDay === 0 ? 6 : currentDay - 1;
  const mondayKey = addDaysToDateKey(todayStr, -diffToMonday);
  const sundayKey = addDaysToDateKey(mondayKey, 6);

  const { start: mondayStartUTC } = getDayRange(mondayKey, timezone);
  const { end: sundayEndUTC } = getDayRange(sundayKey, timezone);

  const logs = await db
    .select()
    .from(foodLogs)
    .where(
      and(
        eq(foodLogs.userId, user.id),
        gte(foodLogs.date, mondayStartUTC),
        lte(foodLogs.date, sundayEndUTC)
      )
    )
    .orderBy(foodLogs.date);

  const dailyStatsMap = new Map<
    string,
    { date: string; dayName: string; consumed: number; goal: number }
  >();

  for (let i = 0; i < 7; i++) {
    const dateStr = addDaysToDateKey(mondayKey, i);
    const noonUTC = localDateTimeToUTC(dateStr, "12:00", timezone);
    const dayName = new Intl.DateTimeFormat("pt-BR", {
      weekday: "short",
      timeZone: timezone,
    })
      .format(noonUTC)
      .replace(".", "")
      .toUpperCase();

    dailyStatsMap.set(dateStr, {
      date: dateStr,
      dayName,
      consumed: 0,
      goal: kcalGoal,
    });
  }

  for (const log of logs) {
    const dateStr = formatDateKey(log.date, timezone);
    const stat = dailyStatsMap.get(dateStr);
    if (stat) {
      stat.consumed += log.totalCalories;
    }
  }

  const dailyStats = Array.from(dailyStatsMap.values());

  const weekBalance = dailyStats.reduce((acc, s) => {
    if (s.date >= todayStr || s.consumed === 0) {
      return acc;
    }
    return acc + (s.consumed - s.goal);
  }, 0);

  const weekTotalConsumed = dailyStats.reduce((acc, s) => acc + s.consumed, 0);
  const weekTotalGoal = kcalGoal * 7;

  return {
    dailyStats,
    kcalGoal,
    weekTotalConsumed,
    weekTotalGoal,
    weekBalance,
    todayStr,
  };
}
