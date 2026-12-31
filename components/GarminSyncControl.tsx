"use client";

import React, { useCallback, useEffect, useState } from "react";
import { RefreshCw, Watch } from "lucide-react";
import { useRouter } from "next/navigation";

interface GarminSyncControlProps {
  lastSyncAt: string | null;
  autoSyncDue: boolean;
  lastError?: string | null;
}

function formatRelativeSync(iso: string | null): string {
  if (!iso) return "Nunca sincronizado";
  const diffMin = Math.floor((Date.now() - new Date(iso).getTime()) / 60000);
  if (diffMin < 1) return "agora";
  if (diffMin < 60) return `há ${diffMin} min`;
  const diffH = Math.floor(diffMin / 60);
  if (diffH < 24) return `há ${diffH}h`;
  return `há ${Math.floor(diffH / 24)}d`;
}

export function GarminSyncControl({
  lastSyncAt,
  autoSyncDue,
  lastError,
}: GarminSyncControlProps) {
  const router = useRouter();
  const [isSyncing, setIsSyncing] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(lastError || null);
  const [currentSyncIso, setCurrentSyncIso] = useState<string | null>(
    lastSyncAt
  );

  const runSync = useCallback(
    async (trigger: "manual" | "auto") => {
      if (isSyncing) return;
      setIsSyncing(true);
      setError(null);
      if (trigger === "manual") setFeedback(null);

      try {
        const res = await fetch("/api/garmin/sync", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ days: 3, trigger }),
        });
        const data = (await res.json()) as {
          error?: string;
          syncedAt?: string;
          workoutsUpserted?: number;
          summariesUpserted?: number;
        };

        if (!res.ok) {
          throw new Error(data.error || "Erro ao sincronizar Garmin.");
        }

        if (data.syncedAt) setCurrentSyncIso(data.syncedAt);
        if (trigger === "manual") {
          const w = data.workoutsUpserted ?? 0;
          setFeedback(
            w > 0
              ? `Atualizado (${w} ${w === 1 ? "treino" : "treinos"})`
              : "Atualizado"
          );
          setTimeout(() => setFeedback(null), 3000);
        }
        sessionStorage.setItem("garmin_last_auto_sync", String(Date.now()));
        router.refresh();
      } catch (err: unknown) {
        if (trigger === "manual") {
          setError(
            err instanceof Error ? err.message : "Erro ao sincronizar Garmin."
          );
        }
      } finally {
        setIsSyncing(false);
      }
    },
    [isSyncing, router]
  );

  useEffect(() => {
    if (!autoSyncDue) return;
    const lastAttempt = Number(
      sessionStorage.getItem("garmin_last_auto_sync") || 0
    );
    if (Date.now() - lastAttempt < 5 * 60 * 1000) return;
    sessionStorage.setItem("garmin_last_auto_sync", String(Date.now()));
    void runSync("auto");
  }, [autoSyncDue, runSync]);

  return (
    <div className="flex flex-col gap-1">
      <div className="flex items-center justify-between bg-card border border-border rounded-2xl px-4 py-2.5">
        <div className="flex items-center gap-2 min-w-0">
          <Watch size={15} className="text-sky-400 shrink-0" />
          <span className="text-[11px] font-bold text-muted-foreground truncate">
            {feedback ? (
              <span className="text-emerald-400">{feedback}</span>
            ) : (
              <>
                Garmin •{" "}
                <span className="text-foreground">
                  {formatRelativeSync(currentSyncIso)}
                </span>
              </>
            )}
          </span>
        </div>

        <button
          type="button"
          onClick={() => void runSync("manual")}
          disabled={isSyncing}
          aria-label="Sincronizar Garmin"
          className="inline-flex items-center gap-1.5 text-[11px] font-black uppercase tracking-wider text-sky-400 hover:bg-sky-500/10 px-2.5 py-1 rounded-xl transition-colors disabled:opacity-60"
        >
          <RefreshCw size={13} className={isSyncing ? "animate-spin" : ""} />
          <span>{isSyncing ? "Sync..." : "Sync"}</span>
        </button>
      </div>

      {error && (
        <p className="text-[11px] text-red-400 font-bold px-2">{error}</p>
      )}
    </div>
  );
}
