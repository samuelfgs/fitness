"use client";

import React, { useState, useTransition } from "react";
import {
  AlertCircle,
  CheckCircle2,
  ExternalLink,
  Loader2,
  RefreshCw,
  Unplug,
  Watch,
} from "lucide-react";
import {
  disconnectGarmin,
  saveGarminApiKey,
  type GarminConnectionStatus,
} from "@/app/actions/garmin";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { Label } from "@/components/ui/Label";
import { useRouter } from "next/navigation";

interface GarminSettingsCardProps {
  initialStatus: GarminConnectionStatus;
}

export function GarminSettingsCard({ initialStatus }: GarminSettingsCardProps) {
  const router = useRouter();
  const [apiKey, setApiKey] = useState("");
  const [expiryDays, setExpiryDays] = useState(365);
  const [isPending, startTransition] = useTransition();
  const [isSyncing, setIsSyncing] = useState(false);
  const [message, setMessage] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);

  const handleConnect = (e: React.FormEvent) => {
    e.preventDefault();
    setMessage(null);
    startTransition(async () => {
      const res = await saveGarminApiKey({ apiKey, expiryDays });
      if (!res.success) {
        setMessage({
          type: "error",
          text: res.error || "Falha ao validar chave.",
        });
        return;
      }
      setApiKey("");
      setMessage({
        type: "success",
        text: "Garmin conectado e chave validada com sucesso!",
      });
      router.refresh();
    });
  };

  const handleSync = async (days: number) => {
    setIsSyncing(true);
    setMessage(null);
    try {
      const res = await fetch("/api/garmin/sync", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          days,
          trigger: days > 3 ? "backfill" : "manual",
        }),
      });
      const data = (await res.json()) as {
        error?: string;
        summariesUpserted?: number;
        workoutsUpserted?: number;
      };
      if (!res.ok) {
        throw new Error(data.error || "Erro ao sincronizar Garmin.");
      }
      setMessage({
        type: "success",
        text: `Sincronizado! ${data.summariesUpserted ?? 0} dias e ${data.workoutsUpserted ?? 0} treinos atualizados.`,
      });
      router.refresh();
    } catch (err: unknown) {
      setMessage({
        type: "error",
        text: err instanceof Error ? err.message : "Erro ao sincronizar.",
      });
    } finally {
      setIsSyncing(false);
    }
  };

  const handleDisconnect = () => {
    setMessage(null);
    startTransition(async () => {
      try {
        await disconnectGarmin();
        setMessage({
          type: "success",
          text: "Chave Garmin removida deste app.",
        });
        router.refresh();
      } catch {
        setMessage({ type: "error", text: "Erro ao desconectar Garmin." });
      }
    });
  };

  return (
    <div className="bg-card p-6 rounded-[2rem] shadow-sm border border-border space-y-5">
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="p-2.5 rounded-2xl bg-sky-500/10 text-sky-400">
            <Watch size={20} />
          </div>
          <div>
            <h2 className="text-lg font-black text-foreground leading-tight">
              Garmin vívoactive 5
            </h2>
            <p className="text-xs text-muted-foreground font-medium">
              Personal API oficial (passos, kcal, FC e treinos)
            </p>
          </div>
        </div>
        {initialStatus.connected && (
          <span className="text-[10px] font-black uppercase tracking-wider px-2.5 py-1 rounded-full bg-emerald-500/15 text-emerald-400 shrink-0">
            Conectado
          </span>
        )}
      </div>

      {initialStatus.migrationPending && (
        <div className="flex items-start gap-2 p-3.5 rounded-2xl bg-yellow-500/10 border border-yellow-500/20 text-yellow-400 text-xs font-bold">
          <AlertCircle size={16} className="shrink-0 mt-0.5" />
          <span>
            As novas tabelas do Garmin ainda precisam ser aplicadas no banco
            (migration 0014).
          </span>
        </div>
      )}

      {message && (
        <div
          className={`flex items-start gap-2 p-3.5 rounded-2xl text-xs font-bold border ${
            message.type === "success"
              ? "bg-emerald-500/10 border-emerald-500/20 text-emerald-400"
              : "bg-red-500/10 border-red-500/20 text-red-400"
          }`}
        >
          {message.type === "success" ? (
            <CheckCircle2 size={16} className="shrink-0 mt-0.5" />
          ) : (
            <AlertCircle size={16} className="shrink-0 mt-0.5" />
          )}
          <span>{message.text}</span>
        </div>
      )}

      {initialStatus.connected ? (
        <div className="space-y-4">
          <div className="bg-muted/40 rounded-2xl p-4 space-y-1.5 text-xs font-medium text-muted-foreground">
            <p>
              Origem:{" "}
              <span className="text-foreground font-bold">
                {initialStatus.source === "db"
                  ? "Chave salva no app"
                  : "Variável GARMIN_PERSONAL_API_KEY"}
              </span>
            </p>
            <p>
              Último sync:{" "}
              <span className="text-foreground font-bold">
                {initialStatus.lastSyncAt
                  ? new Date(initialStatus.lastSyncAt).toLocaleString("pt-BR")
                  : "Ainda não sincronizado"}
              </span>
            </p>
            {initialStatus.keyExpiresAt && (
              <p>
                Validade estimada da chave:{" "}
                <span className="text-foreground font-bold">
                  {new Date(initialStatus.keyExpiresAt).toLocaleDateString(
                    "pt-BR"
                  )}
                </span>
              </p>
            )}
            {initialStatus.lastError && (
              <p className="text-red-400 font-bold pt-1">
                Último erro: {initialStatus.lastError}
              </p>
            )}
          </div>

          <div className="grid grid-cols-2 gap-2.5">
            <Button
              type="button"
              disabled={isSyncing || isPending}
              onClick={() => void handleSync(3)}
              className="rounded-2xl font-black text-xs h-11 bg-sky-500 hover:bg-sky-600 text-white"
            >
              {isSyncing ? (
                <Loader2 size={15} className="animate-spin" />
              ) : (
                <RefreshCw size={15} />
              )}
              Sincronizar (3d)
            </Button>
            <Button
              type="button"
              variant="outline"
              disabled={isSyncing || isPending}
              onClick={() => void handleSync(14)}
              className="rounded-2xl font-black text-xs h-11"
            >
              Importar 14d
            </Button>
          </div>

          {initialStatus.source === "db" && (
            <button
              type="button"
              disabled={isPending || isSyncing}
              onClick={handleDisconnect}
              className="w-full inline-flex items-center justify-center gap-2 py-2.5 text-xs font-bold text-red-400 hover:bg-red-500/10 rounded-xl transition-colors"
            >
              <Unplug size={14} />
              Desconectar chave Garmin
            </button>
          )}
        </div>
      ) : (
        <form onSubmit={handleConnect} className="space-y-4">
          <a
            href="https://connect.garmin.com/app/settings/personalApiToken"
            target="_blank"
            rel="noopener noreferrer"
            className="flex items-center justify-between p-3.5 rounded-2xl bg-sky-500/10 border border-sky-500/20 text-sky-400 text-xs font-bold hover:bg-sky-500/15 transition-colors"
          >
            <span>Gerar chave no Garmin Connect Web</span>
            <ExternalLink size={14} />
          </a>

          <div className="space-y-2">
            <Label htmlFor="garminApiKey">Personal API Key</Label>
            <Input
              id="garminApiKey"
              type="password"
              value={apiKey}
              onChange={(e) => setApiKey(e.target.value)}
              placeholder="Cole sua chave aqui..."
              className="bg-background/50 border-border rounded-xl h-12"
              required
            />
          </div>

          <div className="space-y-2">
            <Label htmlFor="garminExpiryDays">Validade selecionada na Garmin</Label>
            <select
              id="garminExpiryDays"
              value={expiryDays}
              onChange={(e) => setExpiryDays(Number(e.target.value))}
              className="w-full bg-background/50 border border-border rounded-xl h-12 px-3 text-sm text-foreground"
            >
              <option value={365}>1 ano (365 dias)</option>
              <option value={180}>180 dias</option>
              <option value={90}>90 dias</option>
              <option value={30}>30 dias</option>
            </select>
          </div>

          <Button
            type="submit"
            loading={isPending}
            disabled={!apiKey.trim() || initialStatus.migrationPending}
            className="w-full h-12 rounded-2xl font-black bg-sky-500 hover:bg-sky-600 text-white"
          >
            Conectar e Validar
          </Button>
        </form>
      )}
    </div>
  );
}
