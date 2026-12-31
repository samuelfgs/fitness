"use server";

import { db } from "@/lib/db";
import { weightMeasurements, profiles } from "@/lib/db/schema";
import { createClient } from "@/lib/supabase/server";
import { and, eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { cookies } from "next/headers";
import {
  formatDateKey,
  getValidTimezone,
  localDateTimeToUTC,
} from "@/lib/utils";

export async function logWeight(formData: FormData) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    throw new Error("Unauthorized");
  }

  const weightRaw = formData.get("weight");
  if (!weightRaw) return;

  const weightInKg = parseFloat(weightRaw as string);
  if (!Number.isFinite(weightInKg) || weightInKg <= 0 || weightInKg > 400) {
    throw new Error("Peso inválido.");
  }
  const weightInGrams = Math.round(weightInKg * 1000);

  const cookieStore = await cookies();
  const timezone = getValidTimezone(cookieStore.get("user-timezone")?.value);
  const dateRaw = formData.get("date");
  const todayKey = formatDateKey(new Date(), timezone);

  let logDate = new Date();
  if (
    typeof dateRaw === "string" &&
    /^\d{4}-\d{2}-\d{2}$/.test(dateRaw) &&
    dateRaw !== todayKey
  ) {
    logDate = localDateTimeToUTC(dateRaw, "12:00", timezone);
  }

  await db.insert(weightMeasurements).values({
    userId: user.id,
    weight: weightInGrams,
    date: logDate,
  });

  revalidatePath("/dashboard");
  revalidatePath("/weight");
  revalidatePath("/calendar");
  revalidatePath("/stats");
  redirect("/weight");
}

export async function setAsReference(id: string) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    throw new Error("Unauthorized");
  }

  await db
    .update(weightMeasurements)
    .set({ isReference: false })
    .where(eq(weightMeasurements.userId, user.id));

  await db
    .update(weightMeasurements)
    .set({ isReference: true })
    .where(
      and(eq(weightMeasurements.id, id), eq(weightMeasurements.userId, user.id))
    );

  await db
    .update(profiles)
    .set({ weightReference: "selected" })
    .where(eq(profiles.id, user.id));

  revalidatePath("/dashboard");
  revalidatePath("/weight");
  revalidatePath("/profile");
}

export async function deleteWeight(id: string) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    throw new Error("Unauthorized");
  }

  await db
    .delete(weightMeasurements)
    .where(
      and(eq(weightMeasurements.id, id), eq(weightMeasurements.userId, user.id))
    );

  revalidatePath("/dashboard");
  revalidatePath("/weight");
  revalidatePath("/calendar");
  revalidatePath("/stats");
}
