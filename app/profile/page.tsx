import React from "react";
import { createClient } from "@/lib/supabase/server";
import { redirect } from "next/navigation";
import { getProfile, updateProfile } from "@/app/actions/profile";
import { getGarminConnectionStatus } from "@/app/actions/garmin";
import { GarminSettingsCard } from "@/components/GarminSettingsCard";
import DesiredWeightInput from "@/components/DesiredWeightInput";
import BottomNav from "@/components/BottomNav";
import {
  ArrowLeft,
  Calendar,
  CheckCircle2,
  Droplets,
  Ruler,
  Scale,
  TrendingUp,
  Utensils,
} from "lucide-react";
import Link from "next/link";
import { cookies } from "next/headers";
import { Input } from "@/components/ui/Input";
import { Label } from "@/components/ui/Label";
import { SubmitButton } from "@/components/SubmitButton";
import { db } from "@/lib/db";
import { weightMeasurements } from "@/lib/db/schema";
import { desc, eq } from "drizzle-orm";
import {
  WEIGHT_INPUT_UNIT_COOKIE,
  WEIGHT_UNIT_COOKIE,
  getValidWeightInputUnit,
  weightToGrams,
} from "@/lib/weight";

interface ProfilePageProps {
  searchParams: Promise<{ saved?: string }>;
}

export default async function ProfilePage({ searchParams }: ProfilePageProps) {
  const params = await searchParams;
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return redirect("/");
  }

  const cookieStore = await cookies();
  const initialWeightUnit = getValidWeightInputUnit(
    cookieStore.get(WEIGHT_UNIT_COOKIE)?.value
  );

  const [profile, latestWeightEntry, garminStatus] = await Promise.all([
    getProfile(),
    db
      .select()
      .from(weightMeasurements)
      .where(eq(weightMeasurements.userId, user.id))
      .orderBy(desc(weightMeasurements.date))
      .limit(1),
    getGarminConnectionStatus(),
  ]);

  const latestWeight = latestWeightEntry[0]?.weight ?? 70000;
  const recommendedWaterGoal = Math.round((latestWeight / 1000) * 35);

  async function handleSubmit(formData: FormData) {
    "use server";

    const age = formData.get("age")
      ? parseInt(formData.get("age") as string, 10)
      : undefined;
    const height = formData.get("height")
      ? parseInt(formData.get("height") as string, 10)
      : undefined;
    const desiredWeightRaw = formData.get("desiredWeight");
    const desiredWeightUnit = getValidWeightInputUnit(
      formData.get("desiredWeightUnit") as string | null
    );
    const parsedDesiredWeight =
      typeof desiredWeightRaw === "string" && desiredWeightRaw.trim() !== ""
        ? parseFloat(desiredWeightRaw.trim().replace(",", "."))
        : NaN;
    const desiredWeight =
      Number.isFinite(parsedDesiredWeight) && parsedDesiredWeight > 0
        ? weightToGrams(parsedDesiredWeight, desiredWeightUnit)
        : undefined;
    const weightUnit = getValidWeightInputUnit(
      formData.get("weightUnit") as string | null
    );
    const weightReference = formData.get("weightReference") as
      | string
      | undefined;
    const kcalGoal = formData.get("kcalGoal")
      ? parseInt(formData.get("kcalGoal") as string, 10)
      : undefined;
    const waterGoal = formData.get("waterGoal")
      ? parseInt(formData.get("waterGoal") as string, 10)
      : undefined;

    const actionCookies = await cookies();
    actionCookies.set(WEIGHT_UNIT_COOKIE, weightUnit, {
      path: "/",
      maxAge: 31536000,
      sameSite: "lax",
    });
    actionCookies.set(WEIGHT_INPUT_UNIT_COOKIE, weightUnit, {
      path: "/",
      maxAge: 31536000,
      sameSite: "lax",
    });

    await updateProfile({
      age,
      height,
      desiredWeight,
      weightReference,
      kcalGoal,
      waterGoal,
    });

    redirect("/profile?saved=1");
  }

  return (
    <div className="min-h-screen bg-background pb-36">
      <div className="max-w-md mx-auto pt-8 px-6 space-y-6">
        <header className="flex items-center space-x-4">
          <Link
            href="/dashboard"
            aria-label="Voltar"
            className="h-10 w-10 bg-card rounded-xl border border-border flex items-center justify-center active:scale-95 transition-all"
          >
            <ArrowLeft size={20} />
          </Link>
          <h1 className="text-2xl font-black text-foreground tracking-tight">
            Meu Perfil
          </h1>
        </header>

        {params.saved === "1" && (
          <div className="flex items-center gap-2 p-4 rounded-2xl bg-emerald-500/10 border border-emerald-500/20 text-emerald-400 text-sm font-bold">
            <CheckCircle2 size={18} />
            <span>Perfil salvo com sucesso!</span>
          </div>
        )}

        <GarminSettingsCard initialStatus={garminStatus} />

        <div className="bg-card p-6 rounded-[2rem] shadow-sm border border-border">
          <form action={handleSubmit} className="space-y-6">
            <div className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="age" className="flex items-center space-x-2">
                  <Calendar size={16} className="text-primary" />
                  <span>Idade</span>
                </Label>
                <Input
                  id="age"
                  name="age"
                  type="number"
                  placeholder="Ex: 29"
                  defaultValue={profile?.age || ""}
                  className="bg-background/50 border-border rounded-xl h-12"
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor="height" className="flex items-center space-x-2">
                  <Ruler size={16} className="text-primary" />
                  <span>Altura (cm)</span>
                </Label>
                <Input
                  id="height"
                  name="height"
                  type="number"
                  placeholder="Ex: 176"
                  defaultValue={profile?.height || ""}
                  className="bg-background/50 border-border rounded-xl h-12"
                />
              </div>

              <DesiredWeightInput
                initialGrams={profile?.desiredWeight ?? null}
                initialUnit={initialWeightUnit}
              />

              <div className="space-y-2">
                <Label
                  htmlFor="weightUnit"
                  className="flex items-center space-x-2"
                >
                  <Scale size={16} className="text-primary" />
                  <span>Unidade de Peso</span>
                </Label>
                <select
                  id="weightUnit"
                  name="weightUnit"
                  defaultValue={initialWeightUnit}
                  className="w-full bg-background/50 border border-border rounded-xl h-12 px-3 text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-primary/20"
                >
                  <option value="kg">Quilogramas (kg)</option>
                  <option value="lbs">Libras (lbs)</option>
                </select>
                <p className="text-[10px] text-muted-foreground font-bold px-1 italic">
                  Usada no Dashboard e como padrão ao registrar peso.
                </p>
              </div>

              <div className="space-y-2">
                <Label
                  htmlFor="weightReference"
                  className="flex items-center space-x-2"
                >
                  <TrendingUp size={16} className="text-primary" />
                  <span>Referência de Diferença de Peso</span>
                </Label>
                <select
                  id="weightReference"
                  name="weightReference"
                  defaultValue={profile?.weightReference || "previous"}
                  className="w-full bg-background/50 border border-border rounded-xl h-12 px-3 text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-primary/20"
                >
                  <option value="previous">Peso Anterior</option>
                  <option value="starting">Peso Inicial</option>
                  <option value="desired">Meta de Peso</option>
                  <option value="selected">Peso Selecionado (Estrela)</option>
                </select>
              </div>

              <div className="space-y-2">
                <Label
                  htmlFor="kcalGoal"
                  className="flex items-center space-x-2"
                >
                  <Utensils size={16} className="text-primary" />
                  <span>Meta de Calorias (kcal)</span>
                </Label>
                <Input
                  id="kcalGoal"
                  name="kcalGoal"
                  type="number"
                  placeholder="Ex: 1750"
                  defaultValue={profile?.kcalGoal || ""}
                  className="bg-background/50 border-border rounded-xl h-12"
                />
              </div>

              <div className="space-y-2">
                <Label
                  htmlFor="waterGoal"
                  className="flex items-center space-x-2"
                >
                  <Droplets size={16} className="text-primary" />
                  <span>Meta de Água (ml)</span>
                </Label>
                <Input
                  id="waterGoal"
                  name="waterGoal"
                  type="number"
                  placeholder="Ex: 2500"
                  defaultValue={profile?.waterGoal || ""}
                  className="bg-background/50 border-border rounded-xl h-12"
                />
                <p className="text-[10px] text-muted-foreground font-bold px-1 italic">
                  Recomendado: {recommendedWaterGoal}ml (35ml por kg)
                </p>
              </div>
            </div>

            <SubmitButton className="w-full h-14 rounded-2xl font-black text-lg shadow-lg shadow-primary/20">
              Salvar Perfil
            </SubmitButton>
          </form>
        </div>
      </div>
      <BottomNav />
    </div>
  );
}
