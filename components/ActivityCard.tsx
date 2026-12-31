"use client";

import React, { useState, useTransition } from "react";
import { Activity, ActivityType } from "@/lib/types";
import { ACTIVITY_ICONS, ACTIVITY_COLORS } from "@/lib/constants";
import { DEFAULT_TIMEZONE, formatDateBR, formatTimeBR } from "@/lib/utils";
import { deleteWorkout } from "@/app/actions/workouts";
import { Check, Loader2, Trash2, X } from "lucide-react";

interface ActivityCardProps {
  activity: Activity;
  timezone?: string;
  allowDelete?: boolean;
  onDelete?: (id: string) => void;
}

const ActivityCard: React.FC<ActivityCardProps> = ({
  activity,
  timezone = DEFAULT_TIMEZONE,
  allowDelete = false,
  onDelete,
}) => {
  const [confirming, setConfirming] = useState(false);
  const [isPending, startTransition] = useTransition();

  const Icon =
    ACTIVITY_ICONS[activity.type] || ACTIVITY_ICONS[ActivityType.Other];
  const colorClass =
    ACTIVITY_COLORS[activity.type] || ACTIVITY_COLORS[ActivityType.Other];

  const dateLabel = formatDateBR(activity.date, timezone, {
    day: "2-digit",
    month: "short",
  });
  const timeLabel = formatTimeBR(activity.date, timezone);

  const typeBadge =
    activity.details && typeof activity.details.type === "string"
      ? activity.details.type
      : null;

  const handleConfirmDelete = () => {
    if (onDelete) {
      onDelete(activity.id);
      setConfirming(false);
      return;
    }
    startTransition(async () => {
      try {
        await deleteWorkout(activity.id);
      } catch (err) {
        console.error("Failed to delete workout:", err);
      } finally {
        setConfirming(false);
      }
    });
  };

  return (
    <div className="bg-card rounded-3xl p-5 shadow-sm border border-border mb-3">
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center space-x-3.5 min-w-0">
          <div className={`p-3 rounded-2xl shrink-0 ${colorClass}`}>
            {Icon && <Icon size={24} />}
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <h3 className="font-bold text-card-foreground truncate">
                {activity.name || activity.type}
              </h3>
              {typeBadge && (
                <span className="text-[10px] font-black uppercase tracking-wider px-2 py-0.5 rounded-lg bg-muted text-muted-foreground shrink-0">
                  {typeBadge}
                </span>
              )}
            </div>
            <p className="text-xs text-muted-foreground font-medium">
              {dateLabel} • {timeLabel}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2.5 shrink-0">
          <div className="text-right">
            <p className="font-black text-card-foreground text-lg leading-tight">
              {activity.durationMinutes} min
            </p>
            {activity.caloriesBurned ? (
              <p className="text-xs text-orange-500 font-bold">
                {activity.caloriesBurned} kcal
              </p>
            ) : null}
          </div>

          {allowDelete && (
            <div className="flex items-center gap-1">
              {confirming ? (
                <>
                  <button
                    type="button"
                    aria-label="Confirmar exclusão do treino"
                    disabled={isPending}
                    onClick={handleConfirmDelete}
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
                    aria-label="Cancelar exclusão"
                    disabled={isPending}
                    onClick={() => setConfirming(false)}
                    className="p-2 rounded-xl bg-muted text-muted-foreground hover:text-foreground transition-colors"
                  >
                    <X size={15} />
                  </button>
                </>
              ) : (
                <button
                  type="button"
                  aria-label="Excluir treino"
                  onClick={() => setConfirming(true)}
                  className="p-2 rounded-xl text-muted-foreground hover:text-red-400 hover:bg-red-500/10 transition-colors"
                >
                  <Trash2 size={16} />
                </button>
              )}
            </div>
          )}
        </div>
      </div>

      {activity.description && (
        <p className="mt-3 pt-3 border-t border-border/50 text-xs text-muted-foreground font-medium">
          {activity.description}
        </p>
      )}
    </div>
  );
};

export default ActivityCard;
