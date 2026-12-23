import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";
import type { EventType, StressWeight } from "@/types/acaflow";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export function getDefaultStressWeight(eventType: EventType): StressWeight {
  switch (eventType) {
    case "holiday":
      return 0;
    case "assignment":
      return 2;
    case "viva":
    case "practical":
      return 3;
    case "midsem":
      return 4;
    case "exam":
    case "endsem":
      return 5;
    default:
      return 2;
  }
}

export function getEventTypeLabel(eventType: EventType): string {
  const labels: Record<EventType, string> = {
    holiday: "Holiday",
    assignment: "Assignment",
    viva: "Lab Viva",
    practical: "Practical",
    midsem: "Mid-Sem",
    exam: "Exam",
    endsem: "End-Sem",
  };
  return labels[eventType] ?? eventType;
}

export function formatShortDate(dateStr: string): string {
  const parts = dateStr.split("-").map(Number);
  const year = parts[0] ?? new Date().getUTCFullYear();
  const month = (parts[1] ?? 1) - 1;
  const day = parts[2] ?? 1;
  const dt = new Date(Date.UTC(year, month, day));
  return new Intl.DateTimeFormat("en-IN", {
    day: "2-digit",
    month: "short",
    timeZone: "UTC",
  }).format(dt);
}

export function formatFullDate(dateStr: string): string {
  const parts = dateStr.split("-").map(Number);
  const year = parts[0] ?? new Date().getUTCFullYear();
  const month = (parts[1] ?? 1) - 1;
  const day = parts[2] ?? 1;
  const dt = new Date(Date.UTC(year, month, day));
  return new Intl.DateTimeFormat("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    timeZone: "UTC",
  }).format(dt);
}

export function addDaysToDateStr(dateStr: string, days: number): string {
  const parts = dateStr.split("-").map(Number);
  const year = parts[0] ?? new Date().getUTCFullYear();
  const month = (parts[1] ?? 1) - 1;
  const day = parts[2] ?? 1;
  const dt = new Date(Date.UTC(year, month, day + days));
  const y = dt.getUTCFullYear();
  const m = String(dt.getUTCMonth() + 1).padStart(2, "0");
  const d = String(dt.getUTCDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

export function diffDays(fromDateStr: string, toDateStr: string): number {
  const fallbackYear = new Date().getUTCFullYear();
  const [y1 = fallbackYear, m1 = 1, d1 = 1] = fromDateStr.split("-").map(Number);
  const [y2 = fallbackYear, m2 = 1, d2 = 1] = toDateStr.split("-").map(Number);
  const utc1 = Date.UTC(y1, m1 - 1, d1);
  const utc2 = Date.UTC(y2, m2 - 1, d2);
  return Math.round((utc2 - utc1) / (1000 * 60 * 60 * 24));
}

export function getTodayIstDateString(now: Date = new Date()): string {
  const istFormatter = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Kolkata",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  });
  return istFormatter.format(now);
}

export function getIstTimeParts(now: Date = new Date()): {
  hours: number;
  minutes: number;
  totalMinutes: number;
  dateKey: string;
  formattedTime: string;
} {
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone: "Asia/Kolkata",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).formatToParts(now);

  const get = (type: string) =>
    parts.find((p) => p.type === type)?.value ?? "00";

  const hours = Number(get("hour")) % 24;
  const minutes = Number(get("minute"));
  const dateKey = `${get("year")}-${get("month")}-${get("day")}`;
  const formattedTime = `${String(hours).padStart(2, "0")}:${String(minutes).padStart(2, "0")}`;

  return {
    hours,
    minutes,
    totalMinutes: hours * 60 + minutes,
    dateKey,
    formattedTime,
  };
}

export function generateId(prefix: string): string {
  return `${prefix}_${Math.random().toString(36).slice(2, 10)}${Date.now().toString(36).slice(-4)}`;
}
