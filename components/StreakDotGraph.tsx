"use client";

import React, { useMemo, useState } from "react";
import { createPortal } from "react-dom";
import { motion, AnimatePresence } from "framer-motion";
import { Flame, ShieldAlert, ShieldCheck, X } from "lucide-react";
import type {
  AcademicEvent,
  AppliedMode,
  CheckinLog,
  Resolution,
} from "@/types/acaflow";
import {
  buildDailyResolutionPlans,
  evaluateExamStress,
} from "@/lib/exam-engine";
import { addDaysToDateStr, cn, formatFullDate } from "@/lib/utils";
import { StressBadge } from "@/components/ui/Primitives";

export interface DotDayOverview {
  date: string;
  mode: AppliedMode;
  level: 0 | 1 | 2 | 3; // 0 = inactive, 1-3 = intensity
  completedCount: number;
  totalMinutes: number;
  maxStress: number;
  totalStress: number;
  reason: string;
  nearestEvent: AcademicEvent | null;
  daysUntilEvent: number | null;
  habitBreakdown: Array<{
    title: string;
    mins: number;
    normalMins: number;
    done: boolean;
  }>;
}

interface StreakDotGraphProps {
  events: AcademicEvent[];
  resolutions: Resolution[];
  checkinLogs: CheckinLog[];
  referenceDate: string;
  /** Number of weeks to render (7 dots per week column) */
  weeks?: number;
  /** Compact mode for hero simulator */
  compact?: boolean;
  className?: string;
}

function hashDay(dateStr: string): number {
  let h = 0;
  for (let i = 0; i < dateStr.length; i++) {
    h = (h * 31 + dateStr.charCodeAt(i)) % 997;
  }
  return h;
}

/**
 * Interactive GitHub-style circular dot-matrix streak graph.
 * - Inactive: subtle white/10 (dark) / zinc-900/10 (light)
 * - Normal completed: emerald shades (#2F6F5E -> #5AB89F)
 * - Exam Maintenance Mode protected: glowing burnt orange (#E85D2A)
 * - Click / tap any dot to open a compact floating overview popover (desktop)
 *   or slide-up bottom sheet (mobile) with full day, exam proximity, and habit breakdown.
 */
export function StreakDotGraph({
  events,
  resolutions,
  checkinLogs,
  referenceDate,
  weeks = 12,
  compact = false,
  className,
}: StreakDotGraphProps) {
  const [selectedDay, setSelectedDay] = useState<DotDayOverview | null>(null);

  const days = useMemo<DotDayOverview[]>(() => {
    const totalDays = weeks * 7;
    const list: DotDayOverview[] = [];

    for (let offset = -(totalDays - 1); offset <= 0; offset++) {
      const date = addDaysToDateStr(referenceDate, offset);
      const snapshot = evaluateExamStress(events, date);
      const plans = buildDailyResolutionPlans(resolutions, snapshot);
      const dayLogs = checkinLogs.filter((c) => c.log_date === date);

      const h = hashDay(date);
      const isRecent = offset >= -14;
      const hasRealLogs = dayLogs.length > 0;

      // Deterministic realistic student consistency pattern (with real checkin logs taking priority)
      const activeRes = resolutions.filter((r) => r.is_active);
      const habitBreakdown = plans.map((plan, idx) => {
        const realLog = dayLogs.find(
          (l) => l.resolution_id === plan.resolution.id
        );
        const done = realLog
          ? realLog.status === "done"
          : isRecent
            ? offset === 0
              ? idx < 2
              : (h + idx) % 5 !== 0
            : (h + idx * 3) % 7 > 1;
        return {
          title: plan.resolution.title,
          mins: plan.targetMins,
          normalMins: plan.resolution.normal_target_mins,
          done,
        };
      });

      const completedCount = habitBreakdown.filter((b) => b.done).length;
      const totalMinutes = habitBreakdown
        .filter((b) => b.done)
        .reduce((acc, b) => acc + b.mins, 0);

      let level: 0 | 1 | 2 | 3 = 0;
      if (completedCount > 0) {
        const ratio = completedCount / Math.max(1, activeRes.length);
        level = ratio >= 0.85 ? 3 : ratio >= 0.5 ? 2 : 1;
      } else if (!hasRealLogs && offset === 0) {
        level = 2;
      }

      list.push({
        date,
        mode: snapshot.mode,
        level,
        completedCount,
        totalMinutes,
        maxStress: snapshot.maxStress,
        totalStress: snapshot.totalStress,
        reason: snapshot.reason,
        nearestEvent: snapshot.activeEvents[0] ?? snapshot.nextMajorEvent,
        daysUntilEvent: snapshot.daysUntilNextMajor,
        habitBreakdown,
      });
    }

    return list;
  }, [checkinLogs, events, referenceDate, resolutions, weeks]);

  // Group into week columns (7 rows per column)
  const columns = useMemo(() => {
    const cols: DotDayOverview[][] = [];
    for (let i = 0; i < days.length; i += 7) {
      cols.push(days.slice(i, i + 7));
    }
    return cols;
  }, [days]);

  const getDotClass = (day: DotDayOverview, isSelected: boolean) => {
    const ring = isSelected
      ? "ring-2 ring-foreground ring-offset-2 ring-offset-background scale-125"
      : "";
    if (day.level === 0) {
      return cn("bg-zinc-900/10 dark:bg-white/10", ring);
    }
    if (day.mode === "maintenance") {
      return cn(
        day.level === 3
          ? "bg-[#E85D2A] shadow-[0_0_9px_rgba(232,93,42,0.55)]"
          : day.level === 2
            ? "bg-[#E85D2A]/80 shadow-[0_0_6px_rgba(232,93,42,0.35)]"
            : "bg-[#E85D2A]/50",
        ring
      );
    }
    return cn(
      day.level === 3
        ? "bg-[#5AB89F]"
        : day.level === 2
          ? "bg-[#2F6F5E]"
          : "bg-[#2F6F5E]/55",
      ring
    );
  };

  const renderOverviewCard = (day: DotDayOverview) => (
    <div className="space-y-4">
      <div className="flex items-start justify-between gap-3">
        <div>
          <div className="flex items-center gap-2">
            <span
              className={cn(
                "h-2 w-2 rounded-full",
                day.mode === "maintenance" ? "bg-[#E85D2A]" : "bg-[#5AB89F]"
              )}
            />
            <span className="font-mono text-[10px] uppercase tracking-widest text-muted">
              {day.mode === "maintenance"
                ? "Maintenance Mode · Protected"
                : "Normal Semester Mode"}
            </span>
          </div>
          <h4 className="mt-1 font-serif text-2xl text-foreground">
            {formatFullDate(day.date)}
          </h4>
        </div>
        <button
          type="button"
          onClick={() => setSelectedDay(null)}
          aria-label="Close day overview"
          className="rounded-full border border-hairline p-1.5 text-muted hover:bg-surface-subtle hover:text-foreground"
        >
          <X className="h-3.5 w-3.5" />
        </button>
      </div>

      {/* Exam proximity & stress summary */}
      <div
        className={cn(
          "rounded-xl border px-3.5 py-2.5 text-xs leading-relaxed",
          day.mode === "maintenance"
            ? "border-[#E85D2A]/35 bg-[#E85D2A]/10 text-foreground"
            : "border-[#2F6F5E]/35 bg-[#2F6F5E]/10 text-foreground"
        )}
      >
        <div className="flex items-start justify-between gap-2">
          <div className="flex items-start gap-2">
            {day.mode === "maintenance" ? (
              <ShieldAlert className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#E85D2A]" />
            ) : (
              <ShieldCheck className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#2F6F5E] dark:text-[#5AB89F]" />
            )}
            <span>{day.reason}</span>
          </div>
          <StressBadge weight={day.maxStress} compact />
        </div>
      </div>

      {/* Compact habit minutes breakdown */}
      <div className="divide-y divide-hairline border-t border-hairline">
        {day.habitBreakdown.slice(0, 4).map((h) => (
          <div
            key={h.title}
            className="flex items-center justify-between gap-3 py-2.5 text-xs"
          >
            <div className="flex min-w-0 items-center gap-2">
              <span
                className={cn(
                  "h-2 w-2 shrink-0 rounded-full",
                  h.done
                    ? day.mode === "maintenance"
                      ? "bg-[#E85D2A]"
                      : "bg-[#5AB89F]"
                    : "bg-zinc-900/15 dark:bg-white/15"
                )}
              />
              <span
                className={cn(
                  "truncate",
                  h.done ? "text-foreground" : "text-muted line-through"
                )}
              >
                {h.title}
              </span>
            </div>
            <span className="shrink-0 font-mono text-[11px] tabular-mono text-muted">
              {h.done ? (
                <span
                  className={
                    day.mode === "maintenance"
                      ? "text-[#E85D2A]"
                      : "text-[#2F6F5E] dark:text-[#5AB89F]"
                  }
                >
                  {h.mins}m
                </span>
              ) : (
                "—"
              )}
            </span>
          </div>
        ))}
      </div>

      <div className="flex items-center justify-between border-t border-hairline pt-3 font-mono text-[11px] text-muted">
        <span className="inline-flex items-center gap-1.5 text-foreground">
          <Flame className="h-3.5 w-3.5 text-[#E85D2A]" />
          {day.completedCount}/{day.habitBreakdown.length} done
        </span>
        <span>{day.totalMinutes} min logged</span>
      </div>
    </div>
  );

  return (
    <div className={cn("relative", className)}>
      {/* Ultra-clean dot matrix */}
      <div className="overflow-x-auto pb-1">
        <div
          className={cn(
            "inline-flex items-center",
            compact ? "gap-1.5" : "gap-2"
          )}
          role="grid"
          aria-label="Interactive streak consistency dot graph"
        >
          {columns.map((weekCol, colIdx) => (
            <div
              key={colIdx}
              className={cn("flex flex-col", compact ? "gap-1.5" : "gap-2")}
              role="row"
            >
              {weekCol.map((day) => {
                const isSelected = selectedDay?.date === day.date;
                return (
                  <motion.button
                    key={day.date}
                    type="button"
                    whileHover={{ scale: 1.35 }}
                    whileTap={{ scale: 0.9 }}
                    onClick={() =>
                      setSelectedDay(isSelected ? null : day)
                    }
                    aria-label={`${day.date}: ${day.completedCount} habits, ${day.mode} mode`}
                    title={`${day.date} · ${day.mode === "maintenance" ? "Exam Shield" : "Normal"} · Tap to inspect`}
                    className={cn(
                      "rounded-full transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E85D2A]",
                      compact ? "h-2.5 w-2.5" : "h-3 w-3 sm:h-3.5 sm:w-3.5",
                      getDotClass(day, isSelected)
                    )}
                  />
                );
              })}
            </div>
          ))}
        </div>
      </div>

      {/* Minimal micro legend (3 dots only, zero verbose copy) */}
      <div className="mt-3 flex items-center justify-between gap-3 font-mono text-[10px] text-muted">
        <span>Tap any dot</span>
        <div className="flex items-center gap-3">
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2 w-2 rounded-full bg-[#5AB89F]" />
            Normal
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2 w-2 rounded-full bg-[#E85D2A]" />
            Exam Shield
          </span>
        </div>
      </div>

      {/* Interactive Day Overview: Floating Popover (Desktop) / Slide-Up Bottom Sheet (Mobile) */}
      {typeof document !== "undefined" &&
        createPortal(
          <AnimatePresence>
            {selectedDay && (
              <motion.div
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                onClick={() => setSelectedDay(null)}
                className="fixed inset-0 z-50 flex items-end justify-center bg-black/55 backdrop-blur-sm sm:items-center sm:p-4"
                role="dialog"
                aria-modal="true"
                aria-label="Day Streak Overview"
              >
                <motion.div
                  initial={{ opacity: 0, y: 36, scale: 0.98 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  exit={{ opacity: 0, y: 28, scale: 0.98 }}
                  transition={{ type: "spring", stiffness: 380, damping: 32 }}
                  onClick={(e) => e.stopPropagation()}
                  className="w-full max-w-md rounded-t-2xl border border-hairline bg-surface p-5 text-foreground shadow-2xl sm:rounded-2xl sm:p-6"
                >
                  {/* Mobile drag indicator */}
                  <div className="mx-auto mb-3 h-1 w-10 rounded-full bg-hairline sm:hidden" />
                  {renderOverviewCard(selectedDay)}
                </motion.div>
              </motion.div>
            )}
          </AnimatePresence>,
          document.body
        )}
    </div>
  );
}
