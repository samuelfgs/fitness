import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export const DEFAULT_TIMEZONE = "America/Sao_Paulo";

export function getValidTimezone(tz?: string | null): string {
  if (!tz) return DEFAULT_TIMEZONE;
  try {
    Intl.DateTimeFormat(undefined, { timeZone: tz });
    return tz;
  } catch {
    return DEFAULT_TIMEZONE;
  }
}

export function getTimezoneOffsetMs(date: Date, timeZone: string): number {
  const tz = getValidTimezone(timeZone);
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: tz,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hourCycle: "h23",
  }).formatToParts(date);

  const map: Record<string, number> = {};
  for (const part of parts) {
    if (part.type !== "literal") {
      map[part.type] = Number(part.value);
    }
  }

  const asUTC = Date.UTC(
    map.year,
    map.month - 1,
    map.day,
    map.hour === 24 ? 0 : map.hour,
    map.minute,
    map.second
  );

  const truncatedUtc = Math.floor(date.getTime() / 1000) * 1000;
  return asUTC - truncatedUtc;
}

export function localDateTimeToUTC(
  dateStr: string,
  timeStr: string,
  timeZone: string = DEFAULT_TIMEZONE,
  ms: number = 0
): Date {
  const tz = getValidTimezone(timeZone);
  const [year, month, day] = dateStr.split("-").map(Number);
  const timeParts = timeStr.split(":").map(Number);
  const hour = timeParts[0] || 0;
  const minute = timeParts[1] || 0;
  const second = timeParts[2] || 0;

  const guess = Date.UTC(year, month - 1, day, hour, minute, second, ms);
  const offset1 = getTimezoneOffsetMs(new Date(guess), tz);
  const utc1 = guess - offset1;
  // Second pass handles DST transitions cleanly
  const offset2 = getTimezoneOffsetMs(new Date(utc1), tz);
  return new Date(guess - offset2);
}

export function parseDateTimeLocalToUTC(
  dateTimeLocal: string,
  timeZone: string = DEFAULT_TIMEZONE
): Date {
  const tz = getValidTimezone(timeZone);
  const trimmed = dateTimeLocal.trim();
  // If string already includes timezone info (Z or ±HH:MM), parse directly
  if (/[zZ]$|[+-]\d{2}:\d{2}$/.test(trimmed)) {
    return new Date(trimmed);
  }
  const [datePart, timePart = "00:00"] = trimmed.split("T");
  return localDateTimeToUTC(datePart, timePart, tz);
}

export function formatDateKey(
  date: Date | string,
  timeZone: string = DEFAULT_TIMEZONE
): string {
  const tz = getValidTimezone(timeZone);
  const d = typeof date === "string" ? new Date(date) : date;
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: tz,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(d);
}

export function getDayRange(
  dateOrKey: Date | string = new Date(),
  timeZone: string = DEFAULT_TIMEZONE
): { start: Date; end: Date; dateKey: string } {
  const tz = getValidTimezone(timeZone);
  const dateKey =
    typeof dateOrKey === "string" && /^\d{4}-\d{2}-\d{2}$/.test(dateOrKey)
      ? dateOrKey
      : formatDateKey(dateOrKey, tz);

  const start = localDateTimeToUTC(dateKey, "00:00:00", tz, 0);
  const end = localDateTimeToUTC(dateKey, "23:59:59", tz, 999);
  return { start, end, dateKey };
}

export function getTodayRange(timeZone: string = DEFAULT_TIMEZONE) {
  return getDayRange(new Date(), getValidTimezone(timeZone));
}

export function addDaysToDateKey(dateKey: string, deltaDays: number): string {
  const [y, m, d] = dateKey.split("-").map(Number);
  const utc = new Date(Date.UTC(y, m - 1, d + deltaDays));
  const yy = utc.getUTCFullYear();
  const mm = String(utc.getUTCMonth() + 1).padStart(2, "0");
  const dd = String(utc.getUTCDate()).padStart(2, "0");
  return `${yy}-${mm}-${dd}`;
}

export function getDayOfWeekFromKey(dateKey: string): number {
  const [y, m, d] = dateKey.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d)).getUTCDay(); // 0=Sun..6=Sat
}

export function formatDateBR(
  date: Date | string,
  timeZone: string = DEFAULT_TIMEZONE,
  options: Intl.DateTimeFormatOptions = {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
  }
): string {
  const tz = getValidTimezone(timeZone);
  const d = typeof date === "string" ? new Date(date) : date;
  return new Intl.DateTimeFormat("pt-BR", { timeZone: tz, ...options }).format(d);
}

export function formatTimeBR(
  date: Date | string,
  timeZone: string = DEFAULT_TIMEZONE
): string {
  const tz = getValidTimezone(timeZone);
  const d = typeof date === "string" ? new Date(date) : date;
  return new Intl.DateTimeFormat("pt-BR", {
    timeZone: tz,
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).format(d);
}
