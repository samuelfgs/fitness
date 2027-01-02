export enum ActivityType {
  Running = "running",
  Cycling = "cycling",
  Weightlifting = "weightlifting",
  Yoga = "yoga",
  Swimming = "swimming",
  HIIT = "hiit",
  Walking = "walking",
  Tennis = "tennis",
  Other = "other",
}

export interface Activity {
  id: string;
  type: ActivityType;
  name?: string;
  durationMinutes: number;
  caloriesBurned?: number;
  date: string; // ISO String
  notes?: string;
  description?: string | null;
  details?: Record<string, unknown> | null;
  source?: string | null;
  distanceMeters?: number | null;
  avgHeartRate?: number | null;
  maxHeartRate?: number | null;
}

export interface WeightEntry {
  id: string;
  weight: number;
  weightGrams?: number;
  date: string; // ISO String
}

export interface FoodItemData {
  name: string;
  quantity: string;
  calories: number;
  protein: number;
  carbs: number;
  fat: number;
}

export interface ParsedMealData {
  mealName: string;
  items: FoodItemData[];
  totalCalories: number;
  totalProtein: number;
  totalCarbs: number;
  totalFat: number;
}

export interface FoodLogEntry {
  id: string;
  mealName: string;
  totalCalories: number;
  totalProtein?: number;
  totalCarbs?: number;
  totalFat?: number;
  date: string; // ISO String
  items: FoodItemData[];
}

export interface WaterLogEntry {
  id: string;
  amount: number;
  date: string; // ISO String
}

export interface StepsLogEntry {
  id: string;
  count: number;
  date: string; // ISO String
}

export interface DailyStats {
  date: string;
  totalDuration: number;
  totalCalories: number;
  weight?: number;
  activities: Activity[];
}

export type ViewState =
  | "dashboard"
  | "log-activity"
  | "log-weight"
  | "calendar"
  | "stats";
