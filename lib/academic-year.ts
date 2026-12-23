/**
 * Evergreen Academic Year & New-Year Resolution Cycle Engine.
 * Automatically derives the active academic year and detects the
 * first 3 months of every year (Jan–Mar) for the "New {Year} Resolutions"
 * seasonal rollout — zero annual code updates required.
 */

export type AnnualCyclePhase = "new_year_launch" | "semester_core" | "year_end_rollover";

export interface ResolutionSeasonInfo {
  year: number;
  month: number; // 1-12
  phase: AnnualCyclePhase;
  isNewYearResolutionWindow: boolean; // True during Jan–Mar (months 1–3)
  badgeLabel: string;
  panelHeading: string;
  bannerTitle: string;
  bannerDescription: string;
  windowMonthsLabel: string;
}

export function getIstDateComponents(now: Date = new Date()): {
  year: number;
  month: number;
  day: number;
  isoDate: string;
} {
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone: "Asia/Kolkata",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(now);

  const get = (type: string) =>
    Number(parts.find((p) => p.type === type)?.value ?? "0");

  const year = get("year") || now.getUTCFullYear();
  const month = get("month") || now.getUTCMonth() + 1;
  const day = get("day") || now.getUTCDate();
  const isoDate = `${year}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`;

  return { year, month, day, isoDate };
}

/**
 * Automatically returns the active academic year in IST.
 * During Dec 20–31, pre-rolls into the upcoming New Year so students can
 * prepare their New Year Resolutions ahead of Jan 1 automatically.
 */
export function getActiveAcademicYear(now: Date = new Date()): number {
  const { year, month, day } = getIstDateComponents(now);
  if (month === 12 && day >= 20) {
    return year + 1;
  }
  return year;
}

/**
 * Returns selectable year options centered around the current active year.
 */
export function getSelectableAcademicYears(now: Date = new Date()): number[] {
  const active = getActiveAcademicYear(now);
  return [active - 1, active, active + 1, active + 2];
}

/**
 * Evaluates which annual cycle phase a given ISO date (`YYYY-MM-DD`) falls in:
 * - Months 1–3 (Jan–Mar): "New {Year} Resolutions" Launch Window (first 3 months of every year)
 * - Months 4–9 (Apr–Sep): Core Semester Continuity
 * - Months 10–12 (Oct–Dec): Year-End Review & Next-Year Auto-Rollover
 */
export function getResolutionSeasonForDate(dateStr: string): ResolutionSeasonInfo {
  const parts = dateStr.split("-").map(Number);
  const year = parts[0] || getActiveAcademicYear();
  const month = parts[1] || 1;

  if (month >= 1 && month <= 3) {
    return {
      year,
      month,
      phase: "new_year_launch",
      isNewYearResolutionWindow: true,
      badgeLabel: `New ${year} Resolution Season · Jan–Mar`,
      panelHeading: `New ${year} Resolutions`,
      bannerTitle: `New ${year} Resolution Cycle Active (Jan–Mar)`,
      bannerDescription: `The first 3 months of ${year} automatically unlock New Year Resolution setup, dual exam-proof floors, and carry-forward streaks. After March, this rolls smoothly into semester continuity — and renews automatically for ${year + 1}.`,
      windowMonthsLabel: "Jan – Mar",
    };
  }

  if (month >= 10) {
    const nextYear = year + 1;
    return {
      year,
      month,
      phase: "year_end_rollover",
      isNewYearResolutionWindow: false,
      badgeLabel: `${year} Wrap-Up · Auto-Rollover to ${nextYear}`,
      panelHeading: `${year} Active Resolutions`,
      bannerTitle: `Preparing Automatic ${nextYear} Rollover`,
      bannerDescription: `Your habits stay active through end-sem exams. On January 1, ${nextYear}, the New ${nextYear} Resolutions sprint (Jan–Mar) will open automatically with zero manual setup.`,
      windowMonthsLabel: "Oct – Dec",
    };
  }

  return {
    year,
    month,
    phase: "semester_core",
    isNewYearResolutionWindow: false,
    badgeLabel: `${year} Semester Continuity`,
    panelHeading: `${year} Active Resolutions`,
    bannerTitle: `${year} Habit Continuity Mode`,
    bannerDescription: `Past the Jan–Mar New Year launch window — focus on holding your streaks through mid-sems, practicals, and placements. Next automatic New Year Resolution launch: Jan ${year + 1}.`,
    windowMonthsLabel: "Apr – Sep",
  };
}

/**
 * Replaces the year prefix of any `YYYY-MM-DD` date string while preserving
 * valid month/day boundaries (e.g. Feb 29 -> Feb 28 in non-leap years).
 */
export function shiftDateToYear(dateStr: string, targetYear: number): string {
  const parts = dateStr.split("-").map(Number);
  const month = parts[1] ?? 1;
  const day = parts[2] ?? 1;
  const maxDayInMonth = new Date(Date.UTC(targetYear, month, 0)).getUTCDate();
  const clampedDay = Math.min(day, maxDayInMonth);
  return `${targetYear}-${String(month).padStart(2, "0")}-${String(clampedDay).padStart(2, "0")}`;
}
