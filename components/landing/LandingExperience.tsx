"use client";

import React, { useMemo, useState } from "react";
import { createPortal } from "react-dom";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { motion, AnimatePresence } from "framer-motion";
import {
  ArrowRight,
  CopyCheck,
  FileUp,
  Flame,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  X,
} from "lucide-react";
import { useAcaFlow } from "@/lib/demo-store";
import {
  buildDailyResolutionPlans,
  evaluateExamStress,
} from "@/lib/exam-engine";
import { EditorialButton, StressBadge } from "@/components/ui/Primitives";
import { DotCanvasGraphic } from "@/components/DotCanvasGraphic";
import { StreakDotGraph } from "@/components/StreakDotGraph";
import type { DailyResolutionPlan } from "@/types/acaflow";
import { cn, formatShortDate } from "@/lib/utils";

const FADE_UP = {
  hidden: { opacity: 0, y: 16 },
  show: (delay = 0) => ({
    opacity: 1,
    y: 0,
    transition: {
      duration: 0.42,
      delay,
      ease: [0.22, 1, 0.36, 1] as const,
    },
  }),
};

export function LandingExperience() {
  const router = useRouter();
  const { state, applyTemplatePreset, setReferenceDate } = useAcaFlow();
  const [simScenario, setSimScenario] = useState<"normal" | "midsem">("midsem");
  const [statusSheetOpen, setStatusSheetOpen] = useState(false);
  const [selectedPlan, setSelectedPlan] = useState<DailyResolutionPlan | null>(
    null
  );

  const y = state.activeYear;
  const simDate = simScenario === "midsem" ? `${y}-03-26` : `${y}-02-04`;

  const simSnapshot = useMemo(
    () => evaluateExamStress(state.events, simDate),
    [state.events, simDate]
  );

  const simPlans = useMemo(
    () => buildDailyResolutionPlans(state.resolutions, simSnapshot),
    [state.resolutions, simSnapshot]
  );

  const handleStartTemplate = (preset: "btech" | "gate") => {
    applyTemplatePreset(preset);
    setReferenceDate(simDate);
    router.push("/dashboard");
  };

  return (
    <div className="bg-background text-foreground">
      {/* Ultra-Minimal Visual-First Hero */}
      <section className="border-b border-hairline">
        <div className="mx-auto max-w-[1320px] px-4 py-14 sm:px-6 lg:px-8 lg:py-22">
          <div className="grid grid-cols-1 items-start gap-12 lg:grid-cols-12 lg:gap-16">
            {/* Left Column: High-Contrast Headline + Minimal CTAs (6 cols) */}
            <div className="flex flex-col justify-between pt-2 lg:col-span-6">
              <div>
                <motion.h1
                  variants={FADE_UP}
                  initial="hidden"
                  animate="show"
                  custom={0}
                  className="font-serif text-5xl leading-[1.02] tracking-tight text-foreground sm:text-6xl lg:text-[4.6rem]"
                >
                  Streaks that{" "}
                  <span className="italic text-[#E85D2A]">survive</span> exams.
                </motion.h1>

                <motion.p
                  variants={FADE_UP}
                  initial="hidden"
                  animate="show"
                  custom={0.08}
                  className="mt-5 max-w-md text-base leading-relaxed text-muted"
                >
                  Exam-aware habits and 2-way IST Telegram check-ins built for
                  Indian college schedules.
                </motion.p>

                <motion.div
                  variants={FADE_UP}
                  initial="hidden"
                  animate="show"
                  custom={0.14}
                  className="mt-8 flex flex-wrap items-center gap-3"
                >
                  <Link href="/dashboard">
                    <EditorialButton variant="primary" size="lg">
                      <span>Open Dashboard</span>
                      <ArrowRight className="h-4 w-4" />
                    </EditorialButton>
                  </Link>
                  <Link href="/calendar?upload=1">
                    <EditorialButton variant="outline" size="lg">
                      <FileUp className="h-4 w-4" />
                      <span>Upload PDF</span>
                    </EditorialButton>
                  </Link>
                </motion.div>
              </div>

              {/* Minimal 3-Metric Hairline Strip */}
              <motion.div
                variants={FADE_UP}
                initial="hidden"
                animate="show"
                custom={0.22}
                className="mt-14 grid grid-cols-3 border-t border-hairline pt-6"
              >
                <div className="pr-3">
                  <div className="font-mono text-xl font-semibold tabular-mono text-foreground sm:text-2xl">
                    5-Day
                  </div>
                  <div className="mt-1 font-mono text-[10px] uppercase tracking-wider text-muted">
                    Exam Radar
                  </div>
                </div>
                <div className="border-l border-hairline px-3 sm:px-5">
                  <div className="whitespace-nowrap font-mono text-xl font-semibold tabular-mono text-[#E85D2A] sm:text-2xl">
                    60→15m
                  </div>
                  <div className="mt-1 font-mono text-[10px] uppercase tracking-wider text-muted">
                    Auto Scale
                  </div>
                </div>
                <div className="border-l border-hairline pl-3 sm:pl-5">
                  <div className="font-mono text-xl font-semibold tabular-mono text-[#2F6F5E] dark:text-[#5AB89F] sm:text-2xl">
                    Jan–Mar
                  </div>
                  <div className="mt-1 font-mono text-[10px] uppercase tracking-wider text-muted">
                    Auto Renew
                  </div>
                </div>
              </motion.div>
            </div>

            {/* Right Column: Pure Frameless Canvas Dot Field + Interactive Minimal Simulator (6 cols) */}
            <motion.div
              variants={FADE_UP}
              initial="hidden"
              animate="show"
              custom={0.12}
              className="space-y-6 lg:col-span-6"
            >
              {/* Pure Frameless HTML5 <canvas> Dot Wave — ZERO box, ZERO border, ZERO text */}
              <div className="h-28 w-full sm:h-36">
                <DotCanvasGraphic mode={simSnapshot.mode} spacing={16} />
              </div>

              {/* Sliding Mode Toggle + Tiny Status Pulse (Tap to Inspect) */}
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div
                  className="relative inline-grid grid-cols-2 rounded-full border border-hairline bg-surface/80 p-1"
                  role="tablist"
                  aria-label="Exam stress week simulator"
                >
                  {(
                    [
                      { id: "normal", label: "Normal Week" },
                      { id: "midsem", label: "Exam Week" },
                    ] as const
                  ).map((tab) => {
                    const active = simScenario === tab.id;
                    return (
                      <button
                        key={tab.id}
                        type="button"
                        role="tab"
                        aria-selected={active}
                        onClick={() => setSimScenario(tab.id)}
                        className={cn(
                          "relative z-10 rounded-full px-4 py-1.5 text-xs font-medium transition-colors",
                          active
                            ? "text-white"
                            : "text-muted hover:text-foreground"
                        )}
                      >
                        {active && (
                          <motion.span
                            layoutId="simulator-mode-pill"
                            transition={{
                              type: "spring",
                              stiffness: 420,
                              damping: 32,
                            }}
                            className={cn(
                              "absolute inset-0 -z-10 rounded-full",
                              tab.id === "midsem"
                                ? "bg-[#E85D2A]"
                                : "bg-[#2F6F5E]"
                            )}
                          />
                        )}
                        {tab.label}
                      </button>
                    );
                  })}
                </div>

                {/* Tiny tappable status indicator (replaces bulky alert box) */}
                <button
                  type="button"
                  onClick={() => setStatusSheetOpen(true)}
                  className="inline-flex items-center gap-2 rounded-full border border-hairline px-3 py-1 font-mono text-[11px] text-muted transition-colors hover:border-foreground/25 hover:text-foreground"
                >
                  <span
                    className={cn(
                      "h-2 w-2 rounded-full",
                      simSnapshot.mode === "maintenance"
                        ? "animate-pulse bg-[#E85D2A]"
                        : "bg-[#5AB89F]"
                    )}
                  />
                  <span>
                    {simSnapshot.mode === "maintenance"
                      ? `Shield · S${simSnapshot.maxStress}`
                      : `Normal · S${simSnapshot.maxStress}`}
                  </span>
                </button>
              </div>

              {/* Ultra-Clean Hairline-Divided Single-Line Resolution Rows (Zero Nested Boxes) */}
              <div className="divide-y divide-hairline border-y border-hairline">
                {simPlans.slice(0, 3).map((plan) => (
                  <button
                    key={plan.resolution.id}
                    type="button"
                    onClick={() => setSelectedPlan(plan)}
                    className="flex w-full items-center justify-between gap-4 py-3.5 text-left transition-colors hover:bg-surface-subtle/35"
                  >
                    <span className="truncate text-sm font-medium text-foreground">
                      {plan.resolution.title}
                    </span>
                    <div className="flex shrink-0 items-center gap-3 font-mono text-xs tabular-mono">
                      <span className="inline-flex items-center gap-1 text-muted">
                        <Flame className="h-3 w-3 text-[#E85D2A]" />
                        {plan.resolution.current_streak}d
                      </span>
                      <AnimatePresence mode="popLayout" initial={false}>
                        <motion.span
                          key={`${plan.resolution.id}-${plan.appliedMode}`}
                          initial={{ opacity: 0, y: -4 }}
                          animate={{ opacity: 1, y: 0 }}
                          exit={{ opacity: 0, y: 4 }}
                          transition={{
                            type: "spring",
                            stiffness: 420,
                            damping: 28,
                          }}
                          className={cn(
                            "rounded-full px-2.5 py-0.5 font-semibold",
                            plan.appliedMode === "maintenance"
                              ? "bg-[#E85D2A]/15 text-[#E85D2A]"
                              : "bg-[#2F6F5E]/15 text-[#2F6F5E] dark:text-[#5AB89F]"
                          )}
                        >
                          {plan.targetMins}m
                        </motion.span>
                      </AnimatePresence>
                    </div>
                  </button>
                ))}
              </div>

              {/* Interactive GitHub-Style Dot Streak Graph (Click/Tap any dot for full day overview) */}
              <StreakDotGraph
                events={state.events}
                resolutions={state.resolutions}
                checkinLogs={state.checkinLogs}
                referenceDate={simDate}
                weeks={12}
                compact
              />
            </motion.div>
          </div>
        </div>
      </section>

      {/* Minimal 3-Action Onboarding Strip (Borderless Hairline Grid) */}
      <section className="mx-auto max-w-[1320px] px-4 py-12 sm:px-6 lg:px-8 lg:py-16">
        <div className="grid grid-cols-1 divide-y divide-hairline md:grid-cols-3 md:divide-x md:divide-y-0">
          <Link
            href="/calendar?upload=1"
            className="group flex items-center justify-between gap-4 py-5 md:pr-8 md:py-2"
          >
            <div className="flex items-center gap-3.5">
              <FileUp className="h-4 w-4 shrink-0 text-[#E85D2A]" />
              <div>
                <div className="text-sm font-medium text-foreground">
                  Upload College PDF
                </div>
                <div className="mt-0.5 text-xs text-muted">
                  Extract exam dates with Gemini
                </div>
              </div>
            </div>
            <ArrowRight className="h-4 w-4 shrink-0 text-muted transition-transform group-hover:translate-x-1 group-hover:text-foreground" />
          </Link>

          <Link
            href="/c/btech-sem2"
            className="group flex items-center justify-between gap-4 py-5 md:px-8 md:py-2"
          >
            <div className="flex items-center gap-3.5">
              <CopyCheck className="h-4 w-4 shrink-0 text-[#2F6F5E] dark:text-[#5AB89F]" />
              <div>
                <div className="text-sm font-medium text-foreground">
                  Clone Batchmate Link
                </div>
                <div className="mt-0.5 font-mono text-[11px] text-muted">
                  /c/btech-sem2
                </div>
              </div>
            </div>
            <ArrowRight className="h-4 w-4 shrink-0 text-muted transition-transform group-hover:translate-x-1 group-hover:text-foreground" />
          </Link>

          <div className="flex items-center justify-between gap-4 py-5 md:pl-8 md:py-2">
            <div className="flex items-center gap-3.5">
              <Sparkles className="h-4 w-4 shrink-0 text-foreground" />
              <div>
                <div className="text-sm font-medium text-foreground">
                  Quick Templates
                </div>
                <div className="mt-1 flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => handleStartTemplate("btech")}
                    className="font-mono text-[11px] text-[#E85D2A] hover:underline"
                  >
                    B.Tech ({y})
                  </button>
                  <span className="text-muted">·</span>
                  <button
                    type="button"
                    onClick={() => handleStartTemplate("gate")}
                    className="font-mono text-[11px] text-[#2F6F5E] hover:underline dark:text-[#5AB89F]"
                  >
                    GATE
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Compact Exam Status / Resolution Detail Sheet (On Tap Only) */}
      {typeof document !== "undefined" &&
        createPortal(
          <AnimatePresence>
            {(statusSheetOpen || selectedPlan) && (
              <motion.div
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                onClick={() => {
                  setStatusSheetOpen(false);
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
                          aria-label="Close details"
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
                            Streak
                          </div>
                          <div className="mt-1 text-sm font-semibold">
                            {selectedPlan.resolution.current_streak}d
                          </div>
                        </div>
                      </div>

                      <p className="text-xs leading-relaxed text-muted">
                        {selectedPlan.reason}
                      </p>
                    </div>
                  ) : (
                    <div className="space-y-4">
                      <div className="flex items-start justify-between gap-3">
                        <div className="flex items-center gap-2">
                          {simSnapshot.mode === "maintenance" ? (
                            <ShieldAlert className="h-4 w-4 text-[#E85D2A]" />
                          ) : (
                            <ShieldCheck className="h-4 w-4 text-[#5AB89F]" />
                          )}
                          <h3 className="font-serif text-2xl">
                            {simSnapshot.mode === "maintenance"
                              ? "Exam Shield Active"
                              : "Normal Semester"}
                          </h3>
                        </div>
                        <button
                          type="button"
                          onClick={() => setStatusSheetOpen(false)}
                          aria-label="Close status"
                          className="rounded-full border border-hairline p-1.5 text-muted hover:text-foreground"
                        >
                          <X className="h-3.5 w-3.5" />
                        </button>
                      </div>

                      <p className="text-xs leading-relaxed text-muted">
                        {simSnapshot.reason}
                      </p>

                      {simSnapshot.activeEvents.length > 0 && (
                        <div className="divide-y divide-hairline border-t border-hairline">
                          {simSnapshot.activeEvents.map((evt) => (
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
