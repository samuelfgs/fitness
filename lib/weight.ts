export type WeightInputUnit = "kg" | "lbs";
export type WeightDisplayUnit = "both" | "kg" | "lbs";

export const GRAMS_PER_KG = 1000;
export const GRAMS_PER_LB = 453.59237;
export const LBS_PER_KG = GRAMS_PER_KG / GRAMS_PER_LB;

export const WEIGHT_UNIT_COOKIE = "weight-unit";
export const WEIGHT_INPUT_UNIT_COOKIE = "weight-input-unit";
export const WEIGHT_DISPLAY_UNIT_COOKIE = "weight-display-unit";

export const DEFAULT_WEIGHT_INPUT_UNIT: WeightInputUnit = "kg";
export const DEFAULT_WEIGHT_DISPLAY_UNIT: WeightDisplayUnit = "both";

const COOKIE_MAX_AGE_SECONDS = 31536000;

export function getValidWeightInputUnit(
  value?: string | null
): WeightInputUnit {
  return value === "lbs" ? "lbs" : "kg";
}

export function getValidWeightDisplayUnit(
  value?: string | null
): WeightDisplayUnit {
  if (value === "kg" || value === "lbs" || value === "both") {
    return value;
  }
  return DEFAULT_WEIGHT_DISPLAY_UNIT;
}

export function setWeightInputUnitCookie(unit: WeightInputUnit): void {
  if (typeof document === "undefined") return;
  document.cookie = `${WEIGHT_INPUT_UNIT_COOKIE}=${encodeURIComponent(unit)}; path=/; max-age=${COOKIE_MAX_AGE_SECONDS}; SameSite=Lax`;
}

export function setWeightDisplayUnitCookie(unit: WeightDisplayUnit): void {
  if (typeof document === "undefined") return;
  document.cookie = `${WEIGHT_DISPLAY_UNIT_COOKIE}=${encodeURIComponent(unit)}; path=/; max-age=${COOKIE_MAX_AGE_SECONDS}; SameSite=Lax`;
}

export function gramsToKg(grams: number): number {
  return grams / GRAMS_PER_KG;
}

export function gramsToLbs(grams: number): number {
  return grams / GRAMS_PER_LB;
}

export function kgToLbs(kg: number): number {
  return kg * LBS_PER_KG;
}

export function lbsToKg(lbs: number): number {
  return lbs / LBS_PER_KG;
}

export function weightToGrams(value: number, unit: WeightInputUnit): number {
  const factor = unit === "lbs" ? GRAMS_PER_LB : GRAMS_PER_KG;
  return Math.round(value * factor);
}

export function gramsToUnit(grams: number, unit: WeightInputUnit): number {
  return unit === "lbs" ? gramsToLbs(grams) : gramsToKg(grams);
}

export function formatNumber(
  value: number,
  decimals = 1,
  trimTrailingZeros = false
): string {
  const rounded = Number(value.toFixed(decimals));
  const normalized = Object.is(rounded, -0) ? 0 : rounded;
  const fixed = normalized.toFixed(decimals);
  if (trimTrailingZeros && decimals > 0) {
    return fixed.replace(/\.0+$/, "");
  }
  return fixed;
}

export function formatWeightValue(
  grams: number,
  unit: WeightInputUnit,
  decimals = 1,
  trimTrailingZeros = false
): string {
  return formatNumber(gramsToUnit(grams, unit), decimals, trimTrailingZeros);
}

export function formatWeightWithUnit(
  grams: number,
  unit: WeightInputUnit,
  decimals = 1,
  trimTrailingZeros = false
): string {
  return `${formatWeightValue(grams, unit, decimals, trimTrailingZeros)} ${unit}`;
}

function formatSignedValue(
  value: number,
  unit: WeightInputUnit,
  decimals: number
): string {
  const rounded = Number(value.toFixed(decimals));
  const normalized = Object.is(rounded, -0) ? 0 : rounded;
  const prefix = normalized > 0 ? "+" : "";
  return `${prefix}${normalized.toFixed(decimals)} ${unit}`;
}

export function formatWeightDiff(
  diffGrams: number,
  displayUnit: WeightDisplayUnit,
  decimals = 1
): string {
  const kgDiff = gramsToKg(diffGrams);
  const lbsDiff = gramsToLbs(diffGrams);

  if (displayUnit === "kg") {
    return formatSignedValue(kgDiff, "kg", decimals);
  }
  if (displayUnit === "lbs") {
    return formatSignedValue(lbsDiff, "lbs", decimals);
  }
  return `${formatSignedValue(kgDiff, "kg", decimals)} • ${formatSignedValue(lbsDiff, "lbs", decimals)}`;
}
