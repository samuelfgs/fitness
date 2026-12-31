import { ActivityType } from "./types";
import {
  Activity,
  Dumbbell,
  Bike,
  Waves,
  Footprints,
  Flame,
  MoreHorizontal,
} from "lucide-react";
import TennisIcon from "@/components/icons/TennisIcon";

export const GEMINI_MODEL_ID = "gemini-3.5-flash-lite";
export const GEMINI_VISION_MODEL_ID = "gemini-3.8-flash";

export const ACTIVITY_ICONS: Record<
  ActivityType,
  React.ComponentType<{ size?: number | string; className?: string }>
> = {
  [ActivityType.Running]: Footprints,
  [ActivityType.Cycling]: Bike,
  [ActivityType.Weightlifting]: Dumbbell,
  [ActivityType.Yoga]: Activity,
  [ActivityType.Swimming]: Waves,
  [ActivityType.HIIT]: Flame,
  [ActivityType.Walking]: Footprints,
  [ActivityType.Tennis]: TennisIcon,
  [ActivityType.Other]: MoreHorizontal,
};

export const ACTIVITY_COLORS: Record<ActivityType, string> = {
  [ActivityType.Running]: "bg-orange-500/10 text-orange-500",
  [ActivityType.Cycling]: "bg-blue-500/10 text-blue-500",
  [ActivityType.Weightlifting]: "bg-stone-500/10 text-stone-500",
  [ActivityType.Yoga]: "bg-purple-500/10 text-purple-500",
  [ActivityType.Swimming]: "bg-cyan-500/10 text-cyan-500",
  [ActivityType.HIIT]: "bg-red-500/10 text-red-500",
  [ActivityType.Walking]: "bg-emerald-500/10 text-emerald-500",
  [ActivityType.Tennis]: "bg-yellow-500/10 text-yellow-500",
  [ActivityType.Other]: "bg-gray-500/10 text-gray-500",
};
