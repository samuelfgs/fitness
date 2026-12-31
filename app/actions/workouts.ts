"use server";

import { db } from "@/lib/db";
import { workouts, weightMeasurements } from "@/lib/db/schema";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { and, eq } from "drizzle-orm";
import { cookies } from "next/headers";
import { getValidTimezone, parseDateTimeLocalToUTC } from "@/lib/utils";

export async function logWorkout(formData: FormData) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    throw new Error("Unauthorized");
  }

  const activityId = formData.get("activityId") as string;
  if (!activityId) {
    throw new Error("Atividade inválida.");
  }

  const durationRaw = formData.get("duration");
  const caloriesRaw = formData.get("calories");
  const startedAtRaw = formData.get("startedAt");
  const notesRaw = formData.get("notes");
  const weightRaw = formData.get("weight");

  const cookieStore = await cookies();
  const timezone = getValidTimezone(cookieStore.get("user-timezone")?.value);

  const duration = durationRaw ? Math.round(Number(durationRaw)) : null;
  const calories = caloriesRaw ? Math.round(Number(caloriesRaw)) : null;
  const startedAt =
    typeof startedAtRaw === "string" && startedAtRaw
      ? parseDateTimeLocalToUTC(startedAtRaw, timezone)
      : new Date();
  const description = typeof notesRaw === "string" ? notesRaw : null;

  const details: Record<string, unknown> = {};
  const standardFields = [
    "activityId",
    "duration",
    "calories",
    "startedAt",
    "notes",
    "weight",
  ];

  formData.forEach((value, key) => {
    if (!standardFields.includes(key) && !key.startsWith("$ACTION_")) {
      details[key] = value;
    }
  });

  await db.insert(workouts).values({
    userId: user.id,
    activityId,
    duration: duration !== null && Number.isFinite(duration) ? duration : null,
    calories: calories !== null && Number.isFinite(calories) ? calories : null,
    startedAt,
    description,
    details,
  });

  if (weightRaw) {
    const weightInKg = parseFloat(weightRaw as string);
    if (Number.isFinite(weightInKg) && weightInKg > 0 && weightInKg < 400) {
      await db.insert(weightMeasurements).values({
        userId: user.id,
        weight: Math.round(weightInKg * 1000),
        date: startedAt,
      });
    }
  }

  revalidatePath("/dashboard");
  revalidatePath("/log/activity");
  revalidatePath("/weight");
  revalidatePath("/calendar");
  revalidatePath("/stats");
  redirect("/dashboard");
}

export async function deleteWorkout(id: string) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    throw new Error("Unauthorized");
  }

  await db
    .delete(workouts)
    .where(and(eq(workouts.id, id), eq(workouts.userId, user.id)));

  revalidatePath("/dashboard");
  revalidatePath("/calendar");
  revalidatePath("/stats");
}
