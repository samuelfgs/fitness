import React from "react";
import { ArrowLeft, Plus } from "lucide-react";
import Link from "next/link";
import { db } from "@/lib/db";
import { weightMeasurements } from "@/lib/db/schema";
import { desc, eq } from "drizzle-orm";
import { createClient } from "@/lib/supabase/server";
import WeightPageClient from "@/components/WeightPageClient";
import { redirect } from "next/navigation";
import { cookies } from "next/headers";
import { getValidTimezone } from "@/lib/utils";
import {
  WEIGHT_DISPLAY_UNIT_COOKIE,
  getValidWeightDisplayUnit,
} from "@/lib/weight";

export default async function WeightPage() {
  const supabase = await createClient();
  const cookieStore = await cookies();
  const timezone = getValidTimezone(cookieStore.get("user-timezone")?.value);
  const displayUnit = getValidWeightDisplayUnit(
    cookieStore.get(WEIGHT_DISPLAY_UNIT_COOKIE)?.value
  );

  if (!supabase) {
    return redirect("/");
  }

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return redirect("/");
  }

  if (!db || typeof db.select !== "function") {
    throw new Error("Service unavailable");
  }

  const weights = await db
    .select()
    .from(weightMeasurements)
    .where(eq(weightMeasurements.userId, user.id))
    .orderBy(desc(weightMeasurements.date));

  return (
    <div className="min-h-screen flex flex-col bg-background pb-24">
      <div className="px-6 py-6 border-b border-border flex items-center justify-between">
        <Link
          href="/dashboard"
          aria-label="Voltar"
          className="p-2 -ml-2 text-foreground bg-muted rounded-xl hover:bg-muted/80 transition-colors"
        >
          <ArrowLeft size={24} />
        </Link>
        <h1 className="text-xl font-black text-foreground tracking-tight">
          Evolução de Peso
        </h1>
        <Link
          href="/log/weight"
          aria-label="Registrar peso"
          className="p-2 -mr-2 text-primary bg-primary/10 rounded-xl hover:bg-primary/20 transition-colors"
        >
          <Plus size={24} />
        </Link>
      </div>

      <WeightPageClient
        weights={weights}
        timezone={timezone}
        initialDisplayUnit={displayUnit}
      />
    </div>
  );
}
