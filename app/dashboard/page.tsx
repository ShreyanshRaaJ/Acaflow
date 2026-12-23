"use client";

import React, { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { motion, AnimatePresence } from "framer-motion";
import {
  ArrowUpRight,
  Calendar,
  Check,
  Clock,
  Flame,
  RotateCcw,
  Share2,
  ShieldAlert,
  ShieldCheck,
  SlidersHorizontal,
  Sparkles,
  X,
} from "lucide-react";
import { useAcaFlow } from "@/lib/demo-store";
import { getSelectableAcademicYears } from "@/lib/academic-year";
import {
  EditorialButton,
  EventTypePill,
  ExamStressMeter,
  StressBadge,
} from "@/components/ui/Primitives";
import { AcaflowLogo } from "@/components/brand/AcaflowLogo";
import { cn, formatFullDate, formatShortDate } from "@/lib/utils";

const BENTO_ITEM = {
  hidden: { opacity: 0, y: 14 },
  show: (delay = 0) => ({
    opacity: 1,
    y: 0,
    transition: { duration: 0.4, delay, ease: [0.22, 1, 0.36, 1] as const },
  }),
};

export default function DashboardPage() {
  const {
    state,
    stressSnapshot,
    dailyPlans,
    seasonInfo,
    setActiveYear,
    setReferenceDate,
    recordCheckin,
    resetDemoWorkspace,
  } = useAcaFlow();

  const y = state.activeYear;
  const [drawerOpen, setDrawerOpen] = useState(false);

  const yearOptions = useMemo(() => {
    const base = getSelectableAcademicYears();
    return base.includes(y) ? base : [...base, y].sort((a, b) => a - b);
  }, [y]);

  const quickSimDates = useMemo(
    () => [
      { label: "New Year Launch", date: `${y}-01-14`, desc: "Jan–Mar sprint, normal stress" },
      { label: "Normal Semester Week", date: `${y}-02-04`, desc: "Clear 5-day horizon" },
      { label: "Mid-Sem Exam Alert", date: `${y}-03-26`, desc: "Maintenance Mode triggered" },
      { label: "End-Sem Crunch", date: `${y}-05-08`, desc: "Peak stress 5/5 exam shield" },
    ],
    [y]
  );

  const [countdownText, setCountdownText] = useState({
    days: 0,
    hours: 0,
    minutes: 0,
    seconds: 0,
    label: `Academic Year ${y}`,
  });

  useEffect(() => {
    const compute = () => {
      const now = new Date();
      const targetIso = stressSnapshot.nextMajorEvent
        ? `${stressSnapshot.nextMajorEvent.start_date}T09:00:00+05:30`
        : `${y}-01-01T00:00:00+05:30`;
      const target = new Date(targetIso);
      const diffMs = Math.max(0, target.getTime() - now.getTime());
      const days = Math.floor(diffMs / (1000 * 60 * 60 * 24));
      const hours = Math.floor((diffMs / (1000 * 60 * 60)) % 24);
      const minutes = Math.floor((diffMs / (1000 * 60)) % 60);
      const seconds = Math.floor((diffMs / 1000) % 60);

      setCountdownText({
        days,
        hours,
        minutes,
        seconds,
        label: stressSnapshot.nextMajorEvent
          ? stressSnapshot.nextMajorEvent.title
          : `Academic Year ${y}`,
      });
    };
    compute();
    const timer = setInterval(compute, 1000);
    return () => clearInterval(timer);
  }, [stressSnapshot.nextMajorEvent, y]);

  const totalActiveStreak = useMemo(
    () => state.resolutions.reduce((acc, r) => acc + r.current_streak, 0),
    [state.resolutions]
  );

  const longestStreak = useMemo(
    () =>
      state.resolutions.reduce(
        (max, r) => (r.longest_streak > max ? r.longest_streak : max),
        0
      ),
    [state.resolutions]
  );

  const weeklyBars = useMemo(() => {
    const labels = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
    const doneCountToday = state.checkinLogs.filter(
      (c) => c.log_date === state.referenceDate && c.status === "done"
    ).length;
    const totalRes = Math.max(1, state.resolutions.length);
    const todayPct = Math.min(100, Math.round((doneCountToday / totalRes) * 100));
    const base = [100, 100, 75, 100, 100, 75, Math.max(50, todayPct)];
    return labels.map((day, i) => ({
      day,
      pct: base[i] ?? 80,
      mode:
        i >= 4 && stressSnapshot.mode === "maintenance"
          ? "maintenance"
          : "normal",
    }));
  }, [
    state.checkinLogs,
    state.referenceDate,
    state.resolutions.length,
    stressSnapshot.mode,
  ]);

  const weeklyAvg = Math.round(
    weeklyBars.reduce((acc, b) => acc + b.pct, 0) / weeklyBars.length
  );

  const upcomingEvents = useMemo(
    () =>
      state.events
        .filter((e) => e.end_date >= state.referenceDate)
        .slice(0, 5),
    [state.events, state.referenceDate]
  );

  return (
    <div className="mx-auto max-w-[1380px] px-4 py-10 sm:px-6 lg:px-8">
      {/* Clean, Uncrowded Dashboard Header */}
      <div className="flex flex-col justify-between gap-6 border-b border-hairline pb-8 lg:flex-row lg:items-end">
        <div>
          <div className="flex items-center gap-3">
            <AcaflowLogo variant="mark" size="md" animated />
            <div className="flex flex-wrap items-center gap-2 font-mono text-[11px] uppercase tracking-widest text-muted">
              <span>Command Dashboard</span>
              <span>·</span>
              <span>{state.user.institution}</span>
            </div>
          </div>
          <h1 className="mt-3 font-serif text-4xl text-foreground sm:text-5xl">
            Good focus, {state.user.full_name.split(" ")[0]}.
          </h1>
          <p className="mt-2 text-sm text-muted">
            Active date:{" "}
            <span className="font-mono text-foreground">
              {formatFullDate(state.referenceDate)}
            </span>{" "}
            · {seasonInfo.badgeLabel}
          </p>
        </div>

        {/* Contextual Controls (moved cleanly out of global navbar) */}
        <div className="flex flex-wrap items-center gap-2.5">
          {/* Live Mode Badge */}
          <span
            className={cn(
              "inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 font-mono text-[10px] uppercase tracking-wider",
              stressSnapshot.mode === "maintenance"
                ? "border-[#E85D2A]/40 bg-[#E85D2A]/10 text-[#E85D2A]"
                : "border-[#2F6F5E]/40 bg-[#2F6F5E]/10 text-[#2F6F5E] dark:text-[#5AB89F]"
            )}
          >
            <span
              className={cn(
                "h-1.5 w-1.5 rounded-full",
                stressSnapshot.mode === "maintenance"
                  ? "bg-[#E85D2A]"
                  : "bg-[#2F6F5E]"
              )}
            />
            {stressSnapshot.mode === "maintenance"
              ? "Maintenance Mode"
              : "Normal Mode"}
          </span>

          {/* Year Selector */}
          <select
            value={y}
            onChange={(e) => setActiveYear(Number(e.target.value))}
            aria-label="Select academic year"
            className="h-9 rounded-lg border border-hairline bg-surface px-3 font-mono text-xs text-foreground transition-colors hover:border-[#E85D2A]/40 focus:border-[#E85D2A] focus:outline-none"
          >
            {yearOptions.map((yr) => (
              <option key={yr} value={yr}>
                Year {yr}
              </option>
            ))}
          </select>

          <Link href={`/c/${state.calendar.share_slug}`}>
            <EditorialButton variant="outline" size="sm" className="h-9">
              <Share2 className="h-3.5 w-3.5" />
              Share Link
            </EditorialButton>
          </Link>

          <EditorialButton
            variant="secondary"
            size="sm"
            className="h-9"
            onClick={() => setDrawerOpen(true)}
          >
            <SlidersHorizontal className="h-3.5 w-3.5" />
            Simulate Date
          </EditorialButton>
        </div>
      </div>

      {/* Spacious Bento Grid Row 1 (gap-6, p-6) */}
      <div className="mt-8 grid grid-cols-1 gap-6 md:grid-cols-12">
        {/* Live Milestone Countdown (5 cols) */}
        <motion.div
          variants={BENTO_ITEM}
          initial="hidden"
          animate="show"
          custom={0}
          className="rounded-xl border border-hairline bg-surface p-6 transition-colors hover:border-foreground/20 md:col-span-5"
        >
          <div className="flex items-center justify-between">
            <span className="font-mono text-[10px] uppercase tracking-widest text-muted">
              LIVE IST MILESTONE COUNTDOWN
            </span>
            <Clock className="h-4 w-4 text-[#E85D2A]" />
          </div>
          <div className="mt-3 truncate text-sm font-medium text-foreground">
            {countdownText.label}
          </div>
          <div className="mt-5 grid grid-cols-4 gap-2.5">
            {[
              {
                label: "DAYS",
                value: String(countdownText.days).padStart(2, "0"),
              },
              {
                label: "HRS",
                value: String(countdownText.hours).padStart(2, "0"),
              },
              {
                label: "MIN",
                value: String(countdownText.minutes).padStart(2, "0"),
              },
              {
                label: "SEC",
                value: String(countdownText.seconds).padStart(2, "0"),
              },
            ].map((unit) => (
              <div
                key={unit.label}
                className="rounded-lg border border-hairline bg-background px-2.5 py-3 text-center"
              >
                <div className="font-mono text-xl font-semibold tabular-mono text-foreground sm:text-2xl">
                  {unit.value}
                </div>
                <div className="mt-0.5 font-mono text-[9px] uppercase tracking-wider text-muted">
                  {unit.label}
                </div>
              </div>
            ))}
          </div>
        </motion.div>

        {/* Dynamic Exam-Stress Meter (4 cols) */}
        <motion.div
          variants={BENTO_ITEM}
          initial="hidden"
          animate="show"
          custom={0.07}
          className="flex flex-col justify-between rounded-xl border border-hairline bg-surface p-6 transition-colors hover:border-foreground/20 md:col-span-4"
        >
          <ExamStressMeter
            scorePercent={stressSnapshot.stressScorePercent}
            maxStress={stressSnapshot.maxStress}
            totalStress={stressSnapshot.totalStress}
            mode={stressSnapshot.mode}
          />
          <div
            className={cn(
              "mt-5 rounded-xl border p-3.5 text-xs leading-relaxed",
              stressSnapshot.mode === "maintenance"
                ? "border-[#E85D2A]/40 bg-[#E85D2A]/10 text-foreground"
                : "border-[#2F6F5E]/40 bg-[#2F6F5E]/10 text-foreground"
            )}
          >
            <div className="flex items-start gap-2.5">
              {stressSnapshot.mode === "maintenance" ? (
                <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-[#E85D2A]" />
              ) : (
                <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-[#2F6F5E] dark:text-[#5AB89F]" />
              )}
              <span>{stressSnapshot.reason}</span>
            </div>
          </div>
        </motion.div>

        {/* Streak Flame Tracker (3 cols) */}
        <motion.div
          variants={BENTO_ITEM}
          initial="hidden"
          animate="show"
          custom={0.14}
          className="flex flex-col justify-between rounded-xl border border-hairline bg-surface p-6 transition-colors hover:border-foreground/20 md:col-span-3"
        >
          <div className="flex items-center justify-between">
            <span className="font-mono text-[10px] uppercase tracking-widest text-muted">
              STREAK ENGINE
            </span>
            <motion.div
              animate={{ scale: [1, 1.14, 1], rotate: [0, -4, 4, 0] }}
              transition={{ repeat: Infinity, duration: 2.6, ease: "easeInOut" }}
            >
              <Flame className="h-5 w-5 text-[#E85D2A]" />
            </motion.div>
          </div>
          <div className="mt-4">
            <div className="font-mono text-4xl font-semibold tabular-mono text-foreground">
              {totalActiveStreak}
              <span className="ml-1.5 text-sm font-normal text-muted">
                days
              </span>
            </div>
            <div className="mt-1.5 font-mono text-xs text-muted">
              Best habit:{" "}
              <span className="text-[#2F6F5E] dark:text-[#5AB89F]">
                {longestStreak}d unbroken
              </span>
            </div>
          </div>
          <div className="mt-5 flex items-center justify-between border-t border-hairline pt-3.5 font-mono text-[11px]">
            <span className="text-muted">Exam Shield</span>
            <span
              className={
                stressSnapshot.mode === "maintenance"
                  ? "text-[#E85D2A]"
                  : "text-[#2F6F5E] dark:text-[#5AB89F]"
              }
            >
              {stressSnapshot.mode === "maintenance" ? "ACTIVE" : "STANDBY"}
            </span>
          </div>
        </motion.div>
      </div>

      {/* Spacious Bento Grid Row 2 (gap-6) */}
      <div className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Daily Resolution Plans (7 cols) */}
        <motion.div
          variants={BENTO_ITEM}
          initial="hidden"
          animate="show"
          custom={0.18}
          className="overflow-hidden rounded-xl border border-hairline bg-surface lg:col-span-7"
        >
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-hairline p-6">
            <div>
              <h2 className="font-serif text-2xl text-foreground">
                Today&apos;s Adaptive Targets
              </h2>
              <p className="mt-0.5 text-xs text-muted">
                {seasonInfo.panelHeading} · Calibrated for{" "}
                {formatShortDate(state.referenceDate)}, {y}.
              </p>
            </div>
            <span
              className={cn(
                "rounded-full border px-3 py-1 font-mono text-[10px] uppercase tracking-wider",
                stressSnapshot.mode === "maintenance"
                  ? "border-[#E85D2A]/40 bg-[#E85D2A]/10 text-[#E85D2A]"
                  : "border-[#2F6F5E]/40 bg-[#2F6F5E]/10 text-[#2F6F5E] dark:text-[#5AB89F]"
              )}
            >
              {stressSnapshot.mode === "maintenance"
                ? "Maintenance Targets"
                : "Normal Targets"}
            </span>
          </div>

          <div className="divide-y divide-hairline">
            {dailyPlans.map((plan) => {
              const todayLog = state.checkinLogs.find(
                (c) =>
                  c.resolution_id === plan.resolution.id &&
                  c.log_date === state.referenceDate
              );
              const isDone = todayLog?.status === "done";
              const isShifted = todayLog?.status === "shifted";

              return (
                <div
                  key={plan.resolution.id}
                  className="flex flex-col justify-between gap-4 p-6 transition-colors hover:bg-surface-subtle/30 sm:flex-row sm:items-center"
                >
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-medium text-foreground">
                        {plan.resolution.title}
                      </span>
                      <span className="rounded-sm border border-hairline bg-surface-subtle px-1.5 py-0.5 font-mono text-[10px] text-muted">
                        {plan.resolution.category}
                      </span>
                    </div>
                    <div className="mt-1.5 flex flex-wrap items-center gap-3 font-mono text-xs text-muted">
                      <span className="inline-flex items-center gap-1 text-[#E85D2A]">
                        <Flame className="h-3.5 w-3.5" />
                        {plan.resolution.current_streak}d streak
                      </span>
                      <span>
                        Target:{" "}
                        <strong className="text-foreground">
                          {plan.targetMins} min
                        </strong>
                        {plan.appliedMode === "maintenance" && (
                          <span className="ml-1 text-[#2F6F5E] dark:text-[#5AB89F]">
                            (normal {plan.resolution.normal_target_mins}m)
                          </span>
                        )}
                      </span>
                    </div>
                  </div>

                  <div className="flex shrink-0 items-center gap-2">
                    <EditorialButton
                      size="sm"
                      variant={isDone ? "sage" : "primary"}
                      onClick={() => recordCheckin(plan.resolution.id, "done")}
                    >
                      <Check className="h-3.5 w-3.5" />
                      {isDone ? "Completed" : `Done (${plan.targetMins}m)`}
                    </EditorialButton>
                    <EditorialButton
                      size="sm"
                      variant="outline"
                      onClick={() =>
                        recordCheckin(plan.resolution.id, "shifted")
                      }
                    >
                      {isShifted ? "Shifted" : "Shift"}
                    </EditorialButton>
                  </div>
                </div>
              );
            })}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-hairline bg-surface-subtle/35 px-6 py-3.5 text-xs">
            <Link
              href="/workflow"
              className="inline-flex items-center gap-1.5 font-medium text-foreground transition-colors hover:text-[#E85D2A]"
            >
              Manage Resolutions &amp; Kanban Board
              <ArrowUpRight className="h-3.5 w-3.5" />
            </Link>
            <Link
              href="/reminders"
              className="font-mono text-[11px] text-muted hover:text-foreground"
            >
              Configure Telegram Check-ins →
            </Link>
          </div>
        </motion.div>

        {/* Right Column: Sunday Reset + Upcoming Milestones (5 cols) */}
        <div className="space-y-6 lg:col-span-5">
          {/* Sunday Reset Weekly Consistency Card */}
          <motion.div
            variants={BENTO_ITEM}
            initial="hidden"
            animate="show"
            custom={0.22}
            className="rounded-xl border border-hairline bg-surface p-6"
          >
            <div className="flex items-start justify-between gap-2">
              <div>
                <div className="flex items-center gap-1.5 font-mono text-[10px] uppercase tracking-widest text-[#2F6F5E] dark:text-[#5AB89F]">
                  <Sparkles className="h-3.5 w-3.5" />
                  SUNDAY RESET · WEEKLY CONSISTENCY
                </div>
                <h2 className="mt-1.5 font-serif text-2xl text-foreground">
                  {weeklyAvg}% Weekly Rhythm
                </h2>
              </div>
              <Link
                href="/reminders"
                className="rounded-lg border border-hairline px-2.5 py-1 font-mono text-[10px] text-muted transition-colors hover:text-foreground"
              >
                Digest Studio
              </Link>
            </div>

            <div className="mt-5 grid grid-cols-7 gap-2.5">
              {weeklyBars.map((bar) => (
                <div key={bar.day} className="flex flex-col items-center gap-2">
                  <div className="flex h-24 w-full items-end rounded-md border border-hairline bg-background p-1">
                    <motion.div
                      initial={{ height: 0 }}
                      animate={{ height: `${bar.pct}%` }}
                      transition={{
                        type: "spring",
                        stiffness: 260,
                        damping: 24,
                      }}
                      className={cn(
                        "w-full rounded-[3px]",
                        bar.mode === "maintenance"
                          ? "bg-[#E85D2A]"
                          : "bg-[#2F6F5E]"
                      )}
                    />
                  </div>
                  <span className="font-mono text-[10px] text-muted">
                    {bar.day}
                  </span>
                </div>
              ))}
            </div>

            <p className="mt-4 text-xs leading-relaxed text-muted">
              Vermilion bars indicate days where Maintenance Mode protected your
              streak ahead of exam pressure.
            </p>
          </motion.div>

          {/* Upcoming Milestones */}
          <motion.div
            variants={BENTO_ITEM}
            initial="hidden"
            animate="show"
            custom={0.28}
            className="overflow-hidden rounded-xl border border-hairline bg-surface"
          >
            <div className="flex items-center justify-between border-b border-hairline px-6 py-4">
              <div className="flex items-center gap-2">
                <Calendar className="h-4 w-4 text-[#E85D2A]" />
                <span className="font-mono text-xs uppercase tracking-wider text-foreground">
                  Upcoming {y} Milestones
                </span>
              </div>
              <Link
                href="/calendar"
                className="font-mono text-[11px] text-muted hover:text-foreground"
              >
                Full Calendar →
              </Link>
            </div>
            <div className="divide-y divide-hairline">
              {upcomingEvents.map((evt) => (
                <div
                  key={evt.id}
                  className="flex items-center justify-between gap-3 px-6 py-3.5 transition-colors hover:bg-surface-subtle/30"
                >
                  <div className="min-w-0">
                    <div className="truncate text-xs font-medium text-foreground">
                      {evt.title}
                    </div>
                    <div className="mt-1 flex items-center gap-2">
                      <EventTypePill eventType={evt.event_type} />
                      <span className="font-mono text-[11px] text-muted">
                        {formatShortDate(evt.start_date)}
                        {evt.end_date !== evt.start_date
                          ? ` – ${formatShortDate(evt.end_date)}`
                          : ""}
                      </span>
                    </div>
                  </div>
                  <StressBadge weight={evt.stress_weight} compact />
                </div>
              ))}
            </div>
          </motion.div>
        </div>
      </div>

      {/* Slide-Over Scenario & Simulation Controls Drawer */}
      <AnimatePresence>
        {drawerOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setDrawerOpen(false)}
            className="fixed inset-0 z-50 flex justify-end bg-black/65 backdrop-blur-sm"
            role="dialog"
            aria-modal="true"
            aria-label="Exam Simulation Controls"
          >
            <motion.div
              initial={{ x: "100%" }}
              animate={{ x: 0 }}
              exit={{ x: "100%" }}
              transition={{ type: "spring", stiffness: 360, damping: 34 }}
              onClick={(e) => e.stopPropagation()}
              className="flex h-full w-full max-w-md flex-col border-l border-hairline bg-surface p-6 text-foreground shadow-2xl"
            >
              <div className="flex items-start justify-between border-b border-hairline pb-4">
                <div>
                  <span className="font-mono text-[10px] uppercase tracking-widest text-[#E85D2A]">
                    EXAM-ENGINE SIMULATOR
                  </span>
                  <h3 className="mt-1 font-serif text-2xl">
                    Date &amp; Semester Controls
                  </h3>
                </div>
                <button
                  type="button"
                  onClick={() => setDrawerOpen(false)}
                  aria-label="Close drawer"
                  className="rounded-lg border border-hairline p-1.5 text-muted hover:bg-surface-subtle hover:text-foreground"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              <div className="mt-6 flex-1 space-y-6 overflow-y-auto">
                <div>
                  <label className="block font-mono text-[10px] uppercase tracking-widest text-muted">
                    Quick Semester Scenarios ({y})
                  </label>
                  <div className="mt-2.5 space-y-2">
                    {quickSimDates.map((item) => {
                      const active = state.referenceDate === item.date;
                      return (
                        <button
                          key={item.date}
                          type="button"
                          onClick={() => setReferenceDate(item.date)}
                          className={cn(
                            "flex w-full items-center justify-between rounded-xl border p-3.5 text-left transition-colors",
                            active
                              ? "border-[#E85D2A] bg-[#E85D2A]/10"
                              : "border-hairline bg-background hover:bg-surface-subtle"
                          )}
                        >
                          <div>
                            <div className="text-sm font-medium text-foreground">
                              {item.label}
                            </div>
                            <div className="mt-0.5 text-xs text-muted">
                              {item.desc}
                            </div>
                          </div>
                          <span className="font-mono text-xs text-muted">
                            {formatShortDate(item.date)}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div>
                  <label className="block font-mono text-[10px] uppercase tracking-widest text-muted">
                    Custom Reference Date
                  </label>
                  <input
                    type="date"
                    value={state.referenceDate}
                    onChange={(e) => {
                      if (e.target.value) setReferenceDate(e.target.value);
                    }}
                    className="mt-2 w-full rounded-lg border border-hairline bg-background px-3 py-2.5 font-mono text-xs text-foreground focus:border-[#E85D2A] focus:outline-none"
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
                  Reset Demo Workspace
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
    </div>
  );
}
