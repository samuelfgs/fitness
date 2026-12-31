"use server";

import { db } from "@/lib/db";
import { waterLogs } from "@/lib/db/schema";
import { createClient } from "@/lib/supabase/server";
import { eq, and } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { cookies } from "next/headers";
import { getValidTimezone, localDateTimeToUTC } from "@/lib/utils";

export async function logWater(formData: FormData) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    throw new Error("Unauthorized");
  }

  const amountRaw = formData.get("amount");
  const dateRaw = formData.get("date");
  const timeRaw = formData.get("time");

  if (!amountRaw) return;

  const amount = Math.round(Number(amountRaw));
  if (!Number.isFinite(amount) || amount <= 0 || amount > 10000) {
    throw new Error("Quantidade inválida.");
  }

  const cookieStore = await cookies();
  const timezone = getValidTimezone(cookieStore.get("user-timezone")?.value);

  let logDate = new Date();
  if (typeof dateRaw === "string" && typeof timeRaw === "string" && dateRaw && timeRaw) {
    logDate = localDateTimeToUTC(dateRaw, timeRaw, timezone);
  }

  await db.insert(waterLogs).values({
    userId: user.id,
    amount,
    date: logDate,
  });

  revalidatePath("/dashboard");
  revalidatePath("/water");
  revalidatePath("/calendar");
  revalidatePath("/stats");
  redirect("/water");
}

export async function quickLogWater(amount: number) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    throw new Error("Unauthorized");
  }

  const rounded = Math.round(Number(amount));
  if (!Number.isFinite(rounded) || rounded <= 0 || rounded > 5000) {
    throw new Error("Quantidade inválida.");
  }

  await db.insert(waterLogs).values({
    userId: user.id,
    amount: rounded,
    date: new Date(),
  });

  revalidatePath("/dashboard");
  revalidatePath("/water");
  revalidatePath("/calendar");
  revalidatePath("/stats");
  return { success: true };
}

export async function deleteWaterLog(id: string) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    throw new Error("Unauthorized");
  }

  await db
    .delete(waterLogs)
    .where(and(eq(waterLogs.id, id), eq(waterLogs.userId, user.id)));

  revalidatePath("/dashboard");
  revalidatePath("/water");
  revalidatePath("/calendar");
  revalidatePath("/stats");
}
