"use client";

import { Check, Loader2, Trash2, X } from "lucide-react";
import { deleteWeight } from "@/app/actions/weight";
import { useState, useTransition } from "react";

interface DeleteWeightButtonProps {
  id: string;
}

export function DeleteWeightButton({ id }: DeleteWeightButtonProps) {
  const [confirming, setConfirming] = useState(false);
  const [isPending, startTransition] = useTransition();

  const handleConfirm = () => {
    startTransition(async () => {
      try {
        await deleteWeight(id);
      } catch (err) {
        console.error("Failed to delete weight:", err);
      } finally {
        setConfirming(false);
      }
    });
  };

  if (confirming) {
    return (
      <div className="inline-flex items-center gap-1">
        <button
          type="button"
          onClick={handleConfirm}
          disabled={isPending}
          aria-label="Confirmar exclusão do peso"
          className="p-2 rounded-lg bg-red-500/15 text-red-400 hover:bg-red-500/25 transition-colors disabled:opacity-50"
        >
          {isPending ? (
            <Loader2 size={14} className="animate-spin" />
          ) : (
            <Check size={14} />
          )}
        </button>
        <button
          type="button"
          onClick={() => setConfirming(false)}
          disabled={isPending}
          aria-label="Cancelar exclusão"
          className="p-2 rounded-lg bg-muted text-muted-foreground hover:text-foreground transition-colors"
        >
          <X size={14} />
        </button>
      </div>
    );
  }

  return (
    <button
      type="button"
      onClick={() => setConfirming(true)}
      aria-label="Excluir registro de peso"
      className="p-2 rounded-lg text-muted-foreground hover:text-red-400 hover:bg-red-500/10 transition-colors"
    >
      <Trash2 size={16} />
    </button>
  );
}
