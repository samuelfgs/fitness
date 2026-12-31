"use server";

import { db } from "@/lib/db";
import { stepsLogs } from "@/lib/db/schema";
import { createClient } from "@/lib/supabase/server";
import { and, desc, eq, gte, lte } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { cookies } from "next/headers";
import { getTodayRange, getValidTimezone } from "@/lib/utils";

export async function logSteps(formData: FormData) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    throw new Error("Unauthorized");
  }

  const countRaw = formData.get("count");
  if (!countRaw) return;

  const count = Math.round(Number(countRaw));
  if (!Number.isFinite(count) || count < 0 || count > 200000) {
    throw new Error("Número de passos inválido.");
  }

  const cookieStore = await cookies();
  const timezone = getValidTimezone(cookieStore.get("user-timezone")?.value);
  const { start, end } = getTodayRange(timezone);

  const [existing] = await db
    .select()
    .from(stepsLogs)
    .where(
      and(
        eq(stepsLogs.userId, user.id),
        gte(stepsLogs.date, start),
        lte(stepsLogs.date, end)
      )
    )
    .orderBy(desc(stepsLogs.date))
    .limit(1);

  if (existing) {
    await db
      .update(stepsLogs)
      .set({ count, date: new Date() })
      .where(and(eq(stepsLogs.id, existing.id), eq(stepsLogs.userId, user.id)));
  } else {
    await db.insert(stepsLogs).values({
      userId: user.id,
      count,
      date: new Date(),
    });
  }

  revalidatePath("/dashboard");
  revalidatePath("/calendar");
  redirect("/dashboard");
}
