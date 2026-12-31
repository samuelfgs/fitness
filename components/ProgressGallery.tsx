"use client";

import React, { useState, useTransition } from "react";
import {
  Calendar,
  Check,
  Columns2,
  Loader2,
  Trash2,
  X,
} from "lucide-react";
import { ProgressPhoto } from "@/lib/db/schema";
import { deleteProgressPhoto } from "@/app/actions/progress-photos";
import { DEFAULT_TIMEZONE, formatDateBR } from "@/lib/utils";

type AngleKey = "frontUrl" | "backUrl" | "sideLeftUrl" | "sideRightUrl";

const ANGLES: Array<{ key: AngleKey; label: string }> = [
  { key: "frontUrl", label: "Frente" },
  { key: "backUrl", label: "Costas" },
  { key: "sideLeftUrl", label: "Esq." },
  { key: "sideRightUrl", label: "Dir." },
];

interface ProgressGalleryProps {
  photos: ProgressPhoto[];
  timezone?: string;
}

export function ProgressGallery({
  photos,
  timezone = DEFAULT_TIMEZONE,
}: ProgressGalleryProps) {
  const [compareMode, setCompareMode] = useState(false);
  const [angle, setAngle] = useState<AngleKey>("frontUrl");
  const [leftId, setLeftId] = useState<string>(photos[photos.length - 1]?.id || "");
  const [rightId, setRightId] = useState<string>(photos[0]?.id || "");
  const [lightbox, setLightbox] = useState<{ url: string; label: string } | null>(
    null
  );
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  const leftPhoto = photos.find((p) => p.id === leftId);
  const rightPhoto = photos.find((p) => p.id === rightId);

  const formatLabel = (p: ProgressPhoto) =>
    formatDateBR(p.date, timezone, {
      day: "2-digit",
      month: "short",
      year: "numeric",
    });

  const handleDelete = (id: string) => {
    startTransition(async () => {
      try {
        await deleteProgressPhoto(id);
      } catch (err) {
        console.error("Failed to delete progress photo:", err);
      } finally {
        setConfirmDeleteId(null);
      }
    });
  };

  return (
    <div className="space-y-6">
      {photos.length >= 2 && (
        <div className="flex justify-end">
          <button
            type="button"
            onClick={() => setCompareMode((v) => !v)}
            className={`inline-flex items-center gap-2 px-4 py-2 rounded-2xl text-xs font-black uppercase tracking-wider border transition-all active:scale-95 ${
              compareMode
                ? "bg-indigo-500 text-white border-indigo-500"
                : "bg-card text-foreground border-border hover:bg-muted"
            }`}
          >
            <Columns2 size={15} />
            {compareMode ? "Sair da comparação" : "Comparar antes / depois"}
          </button>
        </div>
      )}

      {compareMode && photos.length >= 2 && (
        <div className="bg-card rounded-[2rem] border border-border p-4 space-y-4 shadow-sm">
          <div className="grid grid-cols-4 gap-1.5">
            {ANGLES.map((a) => (
              <button
                key={a.key}
                type="button"
                onClick={() => setAngle(a.key)}
                className={`py-2 rounded-xl text-[11px] font-black uppercase tracking-wider transition-all ${
                  angle === a.key
                    ? "bg-indigo-500 text-white"
                    : "bg-muted text-muted-foreground"
                }`}
              >
                {a.label}
              </button>
            ))}
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-2">
              <select
                aria-label="Data antes"
                value={leftId}
                onChange={(e) => setLeftId(e.target.value)}
                className="w-full bg-muted border border-border rounded-xl px-2.5 py-2 text-xs font-bold text-foreground"
              >
                {photos.map((p, idx) => (
                  <option key={p.id} value={p.id}>
                    {formatLabel(p)} (#{photos.length - idx})
                  </option>
                ))}
              </select>
              {leftPhoto?.[angle] ? (
                <button
                  type="button"
                  onClick={() =>
                    setLightbox({
                      url: leftPhoto[angle]!,
                      label: `Antes • ${formatLabel(leftPhoto)}`,
                    })
                  }
                  className="block w-full"
                >
                  <img
                    src={leftPhoto[angle]!}
                    alt="Antes"
                    className="w-full aspect-[3/4] object-cover rounded-xl bg-muted"
                  />
                </button>
              ) : (
                <div className="w-full aspect-[3/4] rounded-xl bg-muted/50 flex items-center justify-center text-xs text-muted-foreground font-bold">
                  Sem foto
                </div>
              )}
            </div>

            <div className="space-y-2">
              <select
                aria-label="Data depois"
                value={rightId}
                onChange={(e) => setRightId(e.target.value)}
                className="w-full bg-muted border border-border rounded-xl px-2.5 py-2 text-xs font-bold text-foreground"
              >
                {photos.map((p, idx) => (
                  <option key={p.id} value={p.id}>
                    {formatLabel(p)} (#{photos.length - idx})
                  </option>
                ))}
              </select>
              {rightPhoto?.[angle] ? (
                <button
                  type="button"
                  onClick={() =>
                    setLightbox({
                      url: rightPhoto[angle]!,
                      label: `Depois • ${formatLabel(rightPhoto)}`,
                    })
                  }
                  className="block w-full"
                >
                  <img
                    src={rightPhoto[angle]!}
                    alt="Depois"
                    className="w-full aspect-[3/4] object-cover rounded-xl bg-muted"
                  />
                </button>
              ) : (
                <div className="w-full aspect-[3/4] rounded-xl bg-muted/50 flex items-center justify-center text-xs text-muted-foreground font-bold">
                  Sem foto
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      <div className="space-y-6">
        {photos.map((entry) => {
          const entryDateLabel = formatDateBR(entry.date, timezone, {
            day: "numeric",
            month: "long",
            year: "numeric",
          });
          const isConfirming = confirmDeleteId === entry.id;
          return (
            <div
              key={entry.id}
              className="bg-card rounded-[2rem] border border-border overflow-hidden shadow-sm"
            >
              <div className="px-5 py-4 border-b border-border/50 bg-muted/30 flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 min-w-0">
                  <Calendar size={16} className="text-muted-foreground shrink-0" />
                  <span className="font-black text-foreground text-xs uppercase tracking-wider truncate">
                    {entryDateLabel}
                  </span>
                </div>
                <div className="flex items-center gap-1 shrink-0">
                  {isConfirming ? (
                    <>
                      <button
                        type="button"
                        disabled={isPending}
                        onClick={() => handleDelete(entry.id)}
                        aria-label="Confirmar exclusão das fotos"
                        className="p-2 rounded-xl bg-red-500/15 text-red-400 hover:bg-red-500/25 transition-colors"
                      >
                        {isPending ? (
                          <Loader2 size={15} className="animate-spin" />
                        ) : (
                          <Check size={15} />
                        )}
                      </button>
                      <button
                        type="button"
                        disabled={isPending}
                        onClick={() => setConfirmDeleteId(null)}
                        aria-label="Cancelar exclusão"
                        className="p-2 rounded-xl bg-muted text-muted-foreground hover:text-foreground transition-colors"
                      >
                        <X size={15} />
                      </button>
                    </>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setConfirmDeleteId(entry.id)}
                      aria-label="Excluir registro de fotos"
                      className="p-2 rounded-xl text-muted-foreground hover:text-red-400 hover:bg-red-500/10 transition-colors"
                    >
                      <Trash2 size={16} />
                    </button>
                  )}
                </div>
              </div>

              <div className="p-4 grid grid-cols-2 gap-2">
                {ANGLES.map(({ key, label }) => {
                  const url = entry[key];
                  if (!url) return null;
                  return (
                    <button
                      key={key}
                      type="button"
                      onClick={() =>
                        setLightbox({ url, label: `${label} • ${entryDateLabel}` })
                      }
                      className="space-y-1 text-left"
                    >
                      <p className="text-[10px] font-bold text-muted-foreground uppercase tracking-widest pl-1">
                        {label}
                      </p>
                      <img
                        src={url}
                        alt={label}
                        className="w-full aspect-[3/4] object-cover rounded-xl bg-muted"
                      />
                    </button>
                  );
                })}
              </div>
            </div>
          );
        })}
      </div>

      {lightbox && (
        <div
          className="fixed inset-0 z-[100] bg-black/90 flex flex-col items-center justify-center p-4"
          onClick={() => setLightbox(null)}
        >
          <div className="w-full max-w-md flex items-center justify-between mb-3">
            <span className="text-sm font-bold text-white/90 truncate pr-4">
              {lightbox.label}
            </span>
            <button
              type="button"
              aria-label="Fechar imagem"
              onClick={() => setLightbox(null)}
              className="p-2 rounded-full bg-white/10 text-white hover:bg-white/20"
            >
              <X size={20} />
            </button>
          </div>
          <img
            src={lightbox.url}
            alt={lightbox.label}
            onClick={(e) => e.stopPropagation()}
            className="max-h-[80vh] w-auto max-w-full rounded-2xl object-contain"
          />
        </div>
      )}
    </div>
  );
}
