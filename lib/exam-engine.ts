import type {
  AcademicEvent,
  AppliedMode,
  DailyResolutionPlan,
  ExamStressSnapshot,
  Resolution,
  TonePreset,
} from "@/types/acaflow";
import {
  addDaysToDateStr,
  diffDays,
  getEventTypeLabel,
  getIstTimeParts,
} from "@/lib/utils";

export const STRESS_LOOKAHEAD_DAYS = 5;
export const MAINTENANCE_MAX_STRESS_THRESHOLD = 4;
export const MAINTENANCE_TOTAL_STRESS_THRESHOLD = 6;

/**
 * Core Exam-Aware Engine:
 * Scans the next 5 days of academic_events from `referenceDate` (inclusive).
 * Computes `maxStress` and `totalStress`.
 * If `maxStress >= 4 || totalStress >= 6`, activates Maintenance Mode so
 * students drop to lighter daily targets and keep their streaks unbroken.
 */
export function evaluateExamStress(
  events: AcademicEvent[],
  referenceDate: string
): ExamStressSnapshot {
  const windowEndDate = addDaysToDateStr(referenceDate, STRESS_LOOKAHEAD_DAYS);

  // An event impacts the 5-day window if its date span overlaps [referenceDate, windowEndDate]
  const activeEvents = events
    .filter(
      (evt) =>
        evt.start_date <= windowEndDate && evt.end_date >= referenceDate
    )
    .sort((a, b) => {
      if (b.stress_weight !== a.stress_weight) {
        return b.stress_weight - a.stress_weight;
      }
      return a.start_date.localeCompare(b.start_date);
    });

  let maxStress = 0;
  let totalStress = 0;

  for (const evt of activeEvents) {
    if (evt.stress_weight > maxStress) {
      maxStress = evt.stress_weight;
    }
    totalStress += evt.stress_weight;
  }

  const isMaintenance =
    maxStress >= MAINTENANCE_MAX_STRESS_THRESHOLD ||
    totalStress >= MAINTENANCE_TOTAL_STRESS_THRESHOLD;

  const mode: AppliedMode = isMaintenance ? "maintenance" : "normal";

  // Find next major event (stress >= 3) on or after referenceDate across full calendar
  const upcomingMajor = events
    .filter((evt) => evt.stress_weight >= 3 && evt.end_date >= referenceDate)
    .sort((a, b) => a.start_date.localeCompare(b.start_date));

  const nextMajorEvent = upcomingMajor[0] ?? null;
  const daysUntilNextMajor = nextMajorEvent
    ? Math.max(0, diffDays(referenceDate, nextMajorEvent.start_date))
    : null;

  let reason: string;
  if (isMaintenance) {
    const primary = activeEvents[0];
    if (primary && maxStress >= MAINTENANCE_MAX_STRESS_THRESHOLD) {
      const daysAway = diffDays(referenceDate, primary.start_date);
      const timing =
        daysAway <= 0
          ? "is underway today"
          : daysAway === 1
            ? "starts tomorrow"
            : `starts in ${daysAway} days`;
      reason = `${primary.title} (${getEventTypeLabel(primary.event_type)}, stress ${primary.stress_weight}/5) ${timing}. Maintenance Mode engaged to protect your streak.`;
    } else {
      reason = `Clustered academic load (${totalStress} cumulative stress across ${activeEvents.length} events in the next 5 days). Maintenance Mode engaged to protect your streak.`;
    }
  } else if (activeEvents.length > 0 && totalStress > 0) {
    reason = `Manageable week (${totalStress} cumulative stress over next 5 days). Full normal resolution targets active.`;
  } else {
    reason =
      "Clear academic runway for the next 5 days. Full normal targets active.";
  }

  // Visual meter score (0 - 100)
  const rawScore = Math.max((maxStress / 5) * 85, (totalStress / 10) * 100);
  const stressScorePercent = Math.min(100, Math.round(rawScore));

  return {
    referenceDate,
    windowEndDate,
    maxStress,
    totalStress,
    mode,
    reason,
    activeEvents,
    nextMajorEvent,
    daysUntilNextMajor,
    stressScorePercent,
  };
}

export function buildDailyResolutionPlans(
  resolutions: Resolution[],
  snapshot: ExamStressSnapshot
): DailyResolutionPlan[] {
  return resolutions
    .filter((r) => r.is_active)
    .map((resolution) => {
      const targetMins =
        snapshot.mode === "maintenance"
          ? resolution.maintenance_target_mins
          : resolution.normal_target_mins;
      const savedMins = Math.max(0, resolution.normal_target_mins - targetMins);
      return {
        resolution,
        appliedMode: snapshot.mode,
        targetMins,
        savedMins,
        reason: snapshot.reason,
      };
    });
}

/**
 * Checks if `nowUtc` (converted to Asia/Kolkata IST) falls within a `windowMinutes`
 * inclusive window of `targetHHMM` (e.g., "07:30"). Handles midnight wraparound cleanly.
 */
export function isWithinIstWindow(
  targetHHMM: string,
  nowUtc: Date = new Date(),
  windowMinutes = 15
): boolean {
  const match = /^([01]\d|2[0-3]):([0-5]\d)$/.exec(targetHHMM.trim());
  if (!match) return false;
  const targetHours = Number(match[1]);
  const targetMins = Number(match[2]);
  const targetTotal = targetHours * 60 + targetMins;

  const { totalMinutes: currentTotal } = getIstTimeParts(nowUtc);

  const directDiff = Math.abs(currentTotal - targetTotal);
  const wrapDiff = 1440 - directDiff;
  const shortestDiff = Math.min(directDiff, wrapDiff);

  return shortestDiff <= windowMinutes;
}

/**
 * Builds deterministic idempotency key for notification_logs UNIQUE(user_id, slot_key).
 */
export function buildNotificationSlotKey(
  istDateKey: string,
  slotType: "morning" | "checkin"
): string {
  return `${istDateKey}:${slotType}`;
}

export interface FormatReminderInput {
  userName: string;
  plans: DailyResolutionPlan[];
  snapshot: ExamStressSnapshot;
  tone: TonePreset;
  slotType: "morning" | "checkin";
  customTemplate?: string;
}

export function renderReminderMessage(input: FormatReminderInput): string {
  const { userName, plans, snapshot, tone, slotType, customTemplate } = input;
  const firstName = userName.split(" ")[0] || "Scholar";
  const primaryPlan = plans[0];
  const resolutionSummary = primaryPlan
    ? `${primaryPlan.resolution.title} (${primaryPlan.targetMins} min)`
    : "Daily Study Habit (15 min)";
  const modeLabel =
    snapshot.mode === "maintenance"
      ? "Maintenance Mode (Streak Protected)"
      : "Normal Semester Mode";
  const examDaysText =
    snapshot.daysUntilNextMajor !== null
      ? snapshot.daysUntilNextMajor === 0
        ? "Today"
        : `${snapshot.daysUntilNextMajor}d`
      : "None soon";

  if (customTemplate && customTemplate.trim().length > 0) {
    return customTemplate
      .replaceAll("{{name}}", firstName)
      .replaceAll("{{resolution}}", resolutionSummary)
      .replaceAll("{{exam_days_left}}", examDaysText)
      .replaceAll("{{mode}}", modeLabel);
  }

  const lines = plans
    .slice(0, 3)
    .map(
      (p) =>
        `• ${p.resolution.title}: ${p.targetMins} min${p.appliedMode === "maintenance" ? ` (down from ${p.resolution.normal_target_mins}m)` : ""} · 🔥 ${p.resolution.current_streak}d`
    )
    .join("\n");

  if (tone === "strict_mentor") {
    const header =
      slotType === "morning"
        ? `AcaFlow 07:30 Brief — ${firstName}`
        : `AcaFlow Night Accountability — ${firstName}`;
    return [
      header,
      `Mode: ${modeLabel} | Next exam milestone: ${examDaysText}`,
      "",
      lines || `• ${resolutionSummary}`,
      "",
      snapshot.mode === "maintenance"
        ? "Exams demand focus. Hit the reduced floor, protect the streak, zero excuses."
        : "Clear calendar ahead. Execute full targets before midnight IST.",
    ].join("\n");
  }

  if (tone === "chill_dost") {
    const header =
      slotType === "morning"
        ? `Subah bakhair ${firstName}! ☕`
        : `Hey ${firstName}, quick night check-in 🌙`;
    return [
      header,
      snapshot.mode === "maintenance"
        ? `Exam heat detected (${examDaysText} away) — switched you to Maintenance Mode so your streak stays safe.`
        : `Chill week on the calendar! Here's today's lineup:`,
      "",
      lines || `• ${resolutionSummary}`,
      "",
      "Tap Done once wrapped, or shift to tomorrow if today got wild.",
    ].join("\n");
  }

  // minimalist
  return [
    `AcaFlow · ${snapshot.mode === "maintenance" ? "MAINT" : "NORMAL"} · Exam: ${examDaysText}`,
    lines || `• ${resolutionSummary}`,
  ].join("\n");
}
