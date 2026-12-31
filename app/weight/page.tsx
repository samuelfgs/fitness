import React from "react";
import { ArrowLeft, Plus, Star } from "lucide-react";
import Link from "next/link";
import { db } from "@/lib/db";
import { weightMeasurements } from "@/lib/db/schema";
import { desc, eq } from "drizzle-orm";
import { createClient } from "@/lib/supabase/server";
import WeightEvolutionChart from "@/components/WeightEvolutionChart";
import { DeleteWeightButton } from "@/components/DeleteWeightButton";
import { setAsReference } from "@/app/actions/weight";
import { redirect } from "next/navigation";
import { cookies } from "next/headers";
import { formatDateBR, getValidTimezone } from "@/lib/utils";

export default async function WeightPage() {
  const supabase = await createClient();
  const cookieStore = await cookies();
  const timezone = getValidTimezone(cookieStore.get("user-timezone")?.value);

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

      <div className="flex-1 p-6">
        <WeightEvolutionChart weights={weights} timezone={timezone} />

        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-xl font-black text-foreground tracking-tight">
              Histórico
            </h2>
            <span className="text-xs font-bold text-muted-foreground">
              {weights.length} registros
            </span>
          </div>

          {weights.length === 0 ? (
            <div className="text-center py-12 bg-card rounded-[2rem] border-2 border-dashed border-border">
              <p className="text-muted-foreground font-bold mb-4">
                Nenhum registro encontrado.
              </p>
              <Link
                href="/log/weight"
                className="text-primary font-black text-sm bg-primary/10 px-6 py-3 rounded-2xl inline-block active:scale-95 transition-all hover:bg-primary/20"
              >
                + Registrar Peso
              </Link>
            </div>
          ) : (
            <div className="bg-card rounded-2xl border border-border overflow-hidden">
              <table className="w-full">
                <thead className="bg-muted/50">
                  <tr>
                    <th className="px-4 py-4 text-left text-xs font-black text-muted-foreground uppercase tracking-widest">
                      Data
                    </th>
                    <th className="px-4 py-4 text-right text-xs font-black text-muted-foreground uppercase tracking-widest">
                      Peso
                    </th>
                    <th className="px-2 py-4 text-right text-xs font-black text-muted-foreground uppercase tracking-widest">
                      Ações
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {weights.map((entry) => (
                    <tr key={entry.id}>
                      <td className="px-4 py-4 text-sm font-bold text-foreground">
                        {formatDateBR(entry.date, timezone)}
                      </td>
                      <td className="px-4 py-4 text-sm font-black text-foreground text-right">
                        {((entry.weight ?? 0) / 1000).toFixed(2).replace(/\.00$/, "")} kg
                      </td>
                      <td className="px-2 py-4 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-0.5">
                          <form
                            action={async () => {
                              "use server";
                              await setAsReference(entry.id);
                            }}
                          >
                            <button
                              type="submit"
                              aria-label={
                                entry.isReference
                                  ? "Referência atual"
                                  : "Definir como referência"
                              }
                              className={`p-2 rounded-lg transition-colors ${
                                entry.isReference
                                  ? "text-yellow-500 bg-yellow-500/10"
                                  : "text-muted-foreground hover:bg-muted"
                              }`}
                              title={
                                entry.isReference
                                  ? "Referência atual"
                                  : "Definir como referência"
                              }
                            >
                              <Star
                                size={16}
                                fill={entry.isReference ? "currentColor" : "none"}
                              />
                            </button>
                          </form>
                          <DeleteWeightButton id={entry.id} />
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
