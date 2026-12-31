import React from "react";
import { AlertCircle, ArrowLeft, Plus } from "lucide-react";
import Link from "next/link";
import { getAllProgressPhotos } from "@/app/actions/progress-photos";
import { ProgressGallery } from "@/components/ProgressGallery";
import { cookies } from "next/headers";
import { getValidTimezone } from "@/lib/utils";

interface ProgressPageProps {
  searchParams: Promise<{ error?: string }>;
}

export default async function ProgressPage({ searchParams }: ProgressPageProps) {
  const params = await searchParams;
  const cookieStore = await cookies();
  const timezone = getValidTimezone(cookieStore.get("user-timezone")?.value);
  const photos = await getAllProgressPhotos();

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
          Evolução Corporal
        </h1>
        <Link
          href="/log/progress"
          aria-label="Adicionar fotos"
          className="p-2 -mr-2 text-primary bg-primary/10 rounded-xl hover:bg-primary/20 transition-colors"
        >
          <Plus size={24} />
        </Link>
      </div>

      <div className="flex-1 p-6 space-y-6">
        {params.error === "no_photos" && (
          <div className="flex items-center gap-2 p-4 rounded-2xl bg-yellow-500/10 border border-yellow-500/20 text-yellow-400 text-sm font-bold">
            <AlertCircle size={18} />
            <span>Nenhuma foto válida foi enviada. Tente novamente.</span>
          </div>
        )}

        {photos.length === 0 ? (
          <div className="text-center py-12 bg-card rounded-[2rem] border-2 border-dashed border-border">
            <p className="text-muted-foreground font-bold mb-4">
              Nenhuma foto registrada.
            </p>
            <Link
              href="/log/progress"
              className="text-primary font-black text-sm bg-primary/10 px-6 py-3 rounded-2xl inline-block active:scale-95 transition-all hover:bg-primary/20"
            >
              + Adicionar Fotos
            </Link>
          </div>
        ) : (
          <ProgressGallery photos={photos} timezone={timezone} />
        )}
      </div>
    </div>
  );
}
