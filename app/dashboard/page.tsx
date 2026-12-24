"use client";

import React, { useEffect, useMemo, useState } from "react";
import { createPortal } from "react-dom";
import Link from "next/link";
import { motion, AnimatePresence } from "framer-motion";
import {
  ArrowUpRight,
  Check,
  Flame,
  RotateCcw,
  Share2,
  ShieldAlert,
  ShieldCheck,
  SlidersHorizontal,
  X,
} from "lucide-react";
import { useAcaFlow } from "@/lib/demo-store";
import { getSelectableAcademicYears } from "@/lib/academic-year";
import { EditorialButton, StressBadge } from "@/components/ui/Primitives";
import { DotCanvasGraphic } from "@/components/DotCanvasGraphic";
import { StreakDotGraph } from "@/components/StreakDotGraph";
import type { DailyResolutionPlan } from "@/types/acaflow";
import { cn, formatFullDate, formatShortDate } from "@/lib/utils";

export default function DashboardPage() {
  const {
    state,
    stressSnapshot,
    dailyPlans,
    setActiveYear,
    setReferenceDate,
    recordCheckin,
    resetDemoWorkspace,
  } = useAcaFlow();

  const y = state.activeYear;
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [modeSheetOpen, setModeSheetOpen] = useState(false);
  const [selectedPlan, setSelectedPlan] = useState<DailyResolutionPlan | null>(
    null
  );

  const yearOptions = useMemo(() => {
    const base = getSelectableAcademicYears();
    return base.includes(y) ? base : [...base, y].sort((a, b) => a - b);
  }, [y]);

  const quickSimDates = useMemo(
    () => [
      { label: "New Year Launch", date: `${y}-01-14` },
      { label: "Normal Week", date: `${y}-02-04` },
      { label: "Mid-Sem Alert", date: `${y}-03-26` },
      { label: "End-Sem Crunch", date: `${y}-05-08` },
    ],
    [y]
  );

  const [countdownDays, setCountdownDays] = useState<number>(0);

  useEffect(() => {
    const compute = () => {
      const now = new Date();
      const targetIso = stressSnapshot.nextMajorEvent
        ? `${stressSnapshot.nextMajorEvent.start_date}T09:00:00+05:30`
        : `${y}-01-01T00:00:00+05:30`;
      const target = new Date(targetIso);
      const diffMs = Math.max(0, target.getTime() - now.getTime());
      setCountdownDays(Math.floor(diffMs / (1000 * 60 * 60 * 24)));
    };
    compute();
    const timer = setInterval(compute, 60000);
    return () => clearInterval(timer);
  }, [stressSnapshot.nextMajorEvent, y]);

  const totalActiveStreak = useMemo(
    () => state.resolutions.reduce((acc, r) => acc + r.current_streak, 0),
    [state.resolutions]
  );

  const upcomingEvents = useMemo(
    () =>
      state.events
        .filter((e) => e.end_date >= state.referenceDate)
        .slice(0, 4),
    [state.events, state.referenceDate]
  );

  return (
    <div className="mx-auto max-w-[1220px] px-4 pb-16 pt-6 sm:px-6 lg:px-8">
      {/* Pure Frameless HTML5 <canvas> Dot Wave Backdrop — ZERO box, ZERO border, ZERO text */}
      <div className="h-28 w-full sm:h-36">
        <DotCanvasGraphic mode={stressSnapshot.mode} spacing={18} />
      </div>

      {/* Minimal Header */}
      <div className="mt-4 flex flex-col justify-between gap-5 border-b border-hairline pb-6 sm:flex-row sm:items-end">
        <div>
          <h1 className="font-serif text-4xl tracking-tight text-foreground sm:text-5xl">
            {state.user.full_name.split(" ")[0]}
          </h1>
          <div className="mt-2 flex flex-wrap items-center gap-3 font-mono text-xs text-muted">
            <span>{formatFullDate(state.referenceDate)}</span>
            <button
              type="button"
              onClick={() => setModeSheetOpen(true)}
              className="inline-flex items-center gap-1.5 rounded-full border border-hairline px-2.5 py-0.5 text-[11px] transition-colors hover:border-foreground/25 hover:text-foreground"
            >
              <span
                className={cn(
                  "h-1.5 w-1.5 rounded-full",
                  stressSnapshot.mode === "maintenance"
                    ? "animate-pulse bg-[#E85D2A]"
                    : "bg-[#5AB89F]"
                )}
              />
              {stressSnapshot.mode === "maintenance"
                ? `Exam Focus · S${stressSnapshot.maxStress}`
                : `Normal · S${stressSnapshot.maxStress}`}
            </button>
          </div>
        </div>

        {/* Compact Contextual Controls */}
        <div className="flex flex-wrap items-center gap-2">
          <select
            value={y}
            onChange={(e) => setActiveYear(Number(e.target.value))}
            aria-label="Select academic year"
            className="h-8 rounded-lg border border-hairline bg-surface px-2.5 font-mono text-xs text-foreground focus:border-[#E85D2A] focus:outline-none"
          >
            {yearOptions.map((yr) => (
              <option key={yr} value={yr}>
                {yr}
              </option>
            ))}
          </select>

          <Link href={`/c/${state.calendar.share_slug}`}>
            <EditorialButton variant="outline" size="sm" aria-label="Share link">
              <Share2 className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Share</span>
            </EditorialButton>
          </Link>

          <EditorialButton
            variant="secondary"
            size="sm"
            onClick={() => setDrawerOpen(true)}
          >
            <SlidersHorizontal className="h-3.5 w-3.5" />
            <span>Simulate</span>
          </EditorialButton>
        </div>
      </div>

      {/* Borderless Hairline KPI Strip (Zero Nested Boxes) */}
      <div className="grid grid-cols-3 divide-x divide-hairline border-b border-hairline py-6">
        <div className="pr-4">
          <div className="font-mono text-2xl font-semibold tabular-mono text-foreground sm:text-3xl">
            {countdownDays}d
          </div>
          <div className="mt-1 truncate font-mono text-[10px] uppercase tracking-wider text-muted">
            {stressSnapshot.nextMajorEvent
              ? stressSnapshot.nextMajorEvent.title.split(" (")[0]
              : "Next Exam"}
          </div>
        </div>

        <button
          type="button"
          onClick={() => setModeSheetOpen(true)}
          className="px-4 text-left transition-opacity hover:opacity-80 sm:px-6"
        >
          <div
            className={cn(
              "font-mono text-2xl font-semibold tabular-mono sm:text-3xl",
              stressSnapshot.mode === "maintenance"
                ? "text-[#E85D2A]"
                : "text-[#2F6F5E] dark:text-[#5AB89F]"
            )}
          >
            {stressSnapshot.stressScorePercent}%
          </div>
          <div className="mt-1 font-mono text-[10px] uppercase tracking-wider text-muted">
            5-Day Stress
          </div>
        </button>

        <div className="pl-4 sm:pl-6">
          <div className="inline-flex items-center gap-1.5 font-mono text-2xl font-semibold tabular-mono text-foreground sm:text-3xl">
            <Flame className="h-5 w-5 text-[#E85D2A]" />
            {totalActiveStreak}d
          </div>
          <div className="mt-1 font-mono text-[10px] uppercase tracking-wider text-muted">
            Total Streak
          </div>
        </div>
      </div>

      {/* Interactive GitHub-Style Dot Streak Graph (Click/Tap any dot for full day overview) */}
      <section className="border-b border-hairline py-8">
        <div className="mb-4 flex items-center justify-between">
          <span className="font-mono text-[11px] uppercase tracking-widest text-muted">
            Consistency Matrix
          </span>
          <Link
            href="/workflow"
            className="inline-flex items-center gap-1 font-mono text-[11px] text-muted hover:text-foreground"
          >
            Workflow <ArrowUpRight className="h-3 w-3" />
          </Link>
        </div>
        <StreakDotGraph
          events={state.events}
          resolutions={state.resolutions}
          checkinLogs={state.checkinLogs}
          referenceDate={state.referenceDate}
          weeks={16}
        />
      </section>

      {/* Main Split: Ultra-Clean Single-Line Habits + Minimal Upcoming Milestones */}
      <div className="mt-8 grid grid-cols-1 gap-10 lg:grid-cols-12">
        {/* Hairline-Divided Single-Line Habits (7 cols) */}
        <section className="lg:col-span-7">
          <div className="mb-3 flex items-center justify-between">
            <span className="font-mono text-[11px] uppercase tracking-widest text-muted">
              Today&apos;s Habits
            </span>
            <span className="font-mono text-[11px] text-muted">
              {stressSnapshot.mode === "maintenance" ? "Exam Focus" : "Normal"}
            </span>
          </div>

          <div className="divide-y divide-hairline border-y border-hairline">
            {dailyPlans.map((plan) => {
              const todayLog = state.checkinLogs.find(
                (c) =>
                  c.resolution_id === plan.resolution.id &&
                  c.log_date === state.referenceDate
              );
              const isDone = todayLog?.status === "done";

              return (
                <div
                  key={plan.resolution.id}
                  className="flex items-center justify-between gap-3 py-3.5 transition-colors hover:bg-surface-subtle/30"
                >
                  <button
                    type="button"
                    onClick={() => setSelectedPlan(plan)}
                    className="flex min-w-0 flex-1 items-center justify-between gap-3 text-left"
                  >
                    <span className="truncate text-sm font-medium text-foreground">
                      {plan.resolution.title}
                    </span>
                    <div className="flex shrink-0 items-center gap-2.5 font-mono text-xs tabular-mono">
                      <span className="inline-flex items-center gap-1 text-muted">
                        <Flame className="h-3 w-3 text-[#E85D2A]" />
                        {plan.resolution.current_streak}d
                      </span>
                      <span
                        className={cn(
                          "rounded-full px-2 py-0.5 font-semibold",
                          plan.appliedMode === "maintenance"
                            ? "bg-[#E85D2A]/15 text-[#E85D2A]"
                            : "bg-[#2F6F5E]/15 text-[#2F6F5E] dark:text-[#5AB89F]"
                        )}
                      >
                        {plan.targetMins}m
                      </span>
                    </div>
                  </button>

                  <motion.button
                    type="button"
                    whileTap={{ scale: 0.92 }}
                    onClick={() => recordCheckin(plan.resolution.id, "done")}
                    aria-label={`Mark ${plan.resolution.title} done`}
                    className={cn(
                      "inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full border transition-colors",
                      isDone
                        ? "border-[#2F6F5E] bg-[#2F6F5E] text-white"
                        : "border-hairline bg-transparent text-muted hover:border-[#E85D2A] hover:text-[#E85D2A]"
                    )}
                  >
                    <Check className="h-3.5 w-3.5" />
                  </motion.button>
                </div>
              );
            })}
          </div>
        </section>

        {/* Minimal Upcoming Milestones (5 cols) */}
        <section className="lg:col-span-5">
          <div className="mb-3 flex items-center justify-between">
            <span className="font-mono text-[11px] uppercase tracking-widest text-muted">
              Upcoming {y}
            </span>
            <Link
              href="/calendar"
              className="inline-flex items-center gap-1 font-mono text-[11px] text-muted hover:text-foreground"
            >
              Calendar <ArrowUpRight className="h-3 w-3" />
            </Link>
          </div>

          <div className="divide-y divide-hairline border-y border-hairline">
            {upcomingEvents.length === 0 ? (
              <div className="py-6 text-xs text-muted">
                No upcoming exams yet.{" "}
                <Link
                  href="/calendar"
                  className="text-[#E85D2A] underline underline-offset-4"
                >
                  Upload PDF or add an event
                </Link>
              </div>
            ) : (
              upcomingEvents.map((evt) => (
                <div
                  key={evt.id}
                  className="flex items-center justify-between gap-3 py-3.5 text-xs"
                >
                  <span className="shrink-0 font-mono text-[11px] text-muted">
                    {formatShortDate(evt.start_date)}
                  </span>
                  <span className="min-w-0 flex-1 truncate text-foreground">
                    {evt.title}
                  </span>
                  <StressBadge weight={evt.stress_weight} compact />
                </div>
              ))
            )}
          </div>
        </section>
      </div>

      {/* Slide-Over Simulation Drawer */}
      <AnimatePresence>
        {drawerOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setDrawerOpen(false)}
            className="fixed inset-0 z-50 flex justify-end bg-black/60 backdrop-blur-sm"
            role="dialog"
            aria-modal="true"
            aria-label="Simulate Academic Date"
          >
            <motion.div
              initial={{ x: "100%" }}
              animate={{ x: 0 }}
              exit={{ x: "100%" }}
              transition={{ type: "spring", stiffness: 360, damping: 34 }}
              onClick={(e) => e.stopPropagation()}
              className="flex h-full w-full max-w-sm flex-col border-l border-hairline bg-surface p-6 text-foreground shadow-2xl"
            >
              <div className="flex items-center justify-between border-b border-hairline pb-4">
                <h3 className="font-serif text-2xl">Simulate Date</h3>
                <button
                  type="button"
                  onClick={() => setDrawerOpen(false)}
                  aria-label="Close drawer"
                  className="rounded-full border border-hairline p-1.5 text-muted hover:text-foreground"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              <div className="mt-5 flex-1 space-y-5 overflow-y-auto">
                <div className="divide-y divide-hairline border-y border-hairline">
                  {quickSimDates.map((item) => {
                    const active = state.referenceDate === item.date;
                    return (
                      <button
                        key={item.date}
                        type="button"
                        onClick={() => {
                          setReferenceDate(item.date);
                          setDrawerOpen(false);
                        }}
                        className={cn(
                          "flex w-full items-center justify-between py-3.5 text-left text-sm transition-colors",
                          active
                            ? "font-medium text-[#E85D2A]"
                            : "text-foreground hover:text-[#E85D2A]"
                        )}
                      >
                        <span>{item.label}</span>
                        <span className="font-mono text-xs text-muted">
                          {formatShortDate(item.date)}
                        </span>
                      </button>
                    );
                  })}
                </div>

                <div>
                  <label className="block font-mono text-[10px] uppercase tracking-widest text-muted">
                    Custom Date
                  </label>
                  <input
                    type="date"
                    value={state.referenceDate}
                    onChange={(e) => {
                      if (e.target.value) setReferenceDate(e.target.value);
                    }}
                    className="mt-2 w-full rounded-lg border border-hairline bg-background px-3 py-2 font-mono text-xs text-foreground"
                  />
                </div>
              </div>

              <div className="flex items-center justify-between border-t border-hairline pt-4">
                <button
                  type="button"
                  onClick={() => {
                    resetDemoWorkspace();
                    setDrawerOpen(false);
                  }}
                  className="inline-flex items-center gap-1.5 font-mono text-xs text-muted hover:text-foreground"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  Reset Demo
                </button>
                <EditorialButton
                  variant="primary"
                  size="sm"
                  onClick={() => setDrawerOpen(false)}
                >
                  Done
                </EditorialButton>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Compact Detail Popover / Mobile Bottom Sheet for Status or Habit Row */}
      {typeof document !== "undefined" &&
        createPortal(
          <AnimatePresence>
            {(modeSheetOpen || selectedPlan) && (
              <motion.div
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                onClick={() => {
                  setModeSheetOpen(false);
                  setSelectedPlan(null);
                }}
                className="fixed inset-0 z-50 flex items-end justify-center bg-black/55 backdrop-blur-sm sm:items-center sm:p-4"
                role="dialog"
                aria-modal="true"
              >
                <motion.div
                  initial={{ opacity: 0, y: 32, scale: 0.98 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  exit={{ opacity: 0, y: 24, scale: 0.98 }}
                  transition={{ type: "spring", stiffness: 380, damping: 32 }}
                  onClick={(e) => e.stopPropagation()}
                  className="w-full max-w-md rounded-t-2xl border border-hairline bg-surface p-5 text-foreground shadow-2xl sm:rounded-2xl sm:p-6"
                >
                  <div className="mx-auto mb-3 h-1 w-10 rounded-full bg-hairline sm:hidden" />

                  {selectedPlan ? (
                    <div className="space-y-4">
                      <div className="flex items-start justify-between gap-3">
                        <div>
                          <span className="font-mono text-[10px] uppercase tracking-widest text-muted">
                            {selectedPlan.resolution.category}
                          </span>
                          <h3 className="mt-1 font-serif text-2xl">
                            {selectedPlan.resolution.title}
                          </h3>
                        </div>
                        <button
                          type="button"
                          onClick={() => setSelectedPlan(null)}
                          aria-label="Close"
                          className="rounded-full border border-hairline p-1.5 text-muted hover:text-foreground"
                        >
                          <X className="h-3.5 w-3.5" />
                        </button>
                      </div>

                      <div className="grid grid-cols-3 divide-x divide-hairline border-y border-hairline py-3 text-center font-mono">
                        <div>
                          <div className="text-[10px] uppercase text-muted">
                            Normal
                          </div>
                          <div className="mt-1 text-sm font-semibold">
                            {selectedPlan.resolution.normal_target_mins}m
                          </div>
                        </div>
                        <div>
                          <div className="text-[10px] uppercase text-muted">
                            Exam Floor
                          </div>
                          <div className="mt-1 text-sm font-semibold text-[#E85D2A]">
                            {selectedPlan.resolution.maintenance_target_mins}m
                          </div>
                        </div>
                        <div>
                          <div className="text-[10px] uppercase text-muted">
                            Best
                          </div>
                          <div className="mt-1 text-sm font-semibold">
                            {selectedPlan.resolution.longest_streak}d
                          </div>
                        </div>
                      </div>

                      <div className="flex items-center justify-end gap-2">
                        <EditorialButton
                          size="sm"
                          variant="outline"
                          onClick={() => {
                            recordCheckin(
                              selectedPlan.resolution.id,
                              "shifted"
                            );
                            setSelectedPlan(null);
                          }}
                        >
                          Shift Tomorrow
                        </EditorialButton>
                        <EditorialButton
                          size="sm"
                          variant="primary"
                          onClick={() => {
                            recordCheckin(selectedPlan.resolution.id, "done");
                            setSelectedPlan(null);
                          }}
                        >
                          Done ({selectedPlan.targetMins}m)
                        </EditorialButton>
                      </div>
                    </div>
                  ) : (
                    <div className="space-y-4">
                      <div className="flex items-start justify-between gap-3">
                        <div className="flex items-center gap-2">
                          {stressSnapshot.mode === "maintenance" ? (
                            <ShieldAlert className="h-4 w-4 text-[#E85D2A]" />
                          ) : (
                            <ShieldCheck className="h-4 w-4 text-[#5AB89F]" />
                          )}
                          <h3 className="font-serif text-2xl">
                            {stressSnapshot.mode === "maintenance"
                              ? "Exam Focus Mode"
                              : "Normal Pace"}
                          </h3>
                        </div>
                        <button
                          type="button"
                          onClick={() => setModeSheetOpen(false)}
                          aria-label="Close"
                          className="rounded-full border border-hairline p-1.5 text-muted hover:text-foreground"
                        >
                          <X className="h-3.5 w-3.5" />
                        </button>
                      </div>

                      <p className="text-xs leading-relaxed text-muted">
                        {stressSnapshot.reason}
                      </p>

                      {stressSnapshot.activeEvents.length > 0 && (
                        <div className="divide-y divide-hairline border-t border-hairline">
                          {stressSnapshot.activeEvents.map((evt) => (
                            <div
                              key={evt.id}
                              className="flex items-center justify-between gap-3 py-2.5 text-xs"
                            >
                              <span className="truncate text-foreground">
                                {evt.title} · {formatShortDate(evt.start_date)}
                              </span>
                              <StressBadge weight={evt.stress_weight} compact />
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  )}
                </motion.div>
              </motion.div>
            )}
          </AnimatePresence>,
          document.body
        )}
    </div>
  );
}
