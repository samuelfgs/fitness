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
import {
  WEIGHT_INPUT_UNIT_COOKIE,
  getValidWeightInputUnit,
  gramsToKg,
  weightToGrams,
} from "@/lib/weight";

export async function logWeight(formData: FormData) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    throw new Error("Unauthorized");
  }

  const weightRaw = formData.get("weight");
  if (!weightRaw || typeof weightRaw !== "string") return;

  const unit = getValidWeightInputUnit(formData.get("unit") as string | null);
  const normalizedWeightRaw = weightRaw.trim().replace(",", ".");
  const weightValue = parseFloat(normalizedWeightRaw);
  const weightInGrams = weightToGrams(weightValue, unit);
  const weightInKg = gramsToKg(weightInGrams);

  if (!Number.isFinite(weightValue) || weightInKg <= 0 || weightInKg > 400) {
    throw new Error("Peso inválido.");
  }

  const cookieStore = await cookies();
  cookieStore.set(WEIGHT_INPUT_UNIT_COOKIE, unit, {
    path: "/",
    maxAge: 31536000,
    sameSite: "lax",
  });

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
