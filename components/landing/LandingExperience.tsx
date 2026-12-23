"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { motion, AnimatePresence } from "framer-motion";
import {
  ArrowRight,
  BellRing,
  CalendarDays,
  CheckCircle2,
  CopyCheck,
  FileUp,
  Flame,
  Layers,
  ShieldCheck,
  Sparkles,
} from "lucide-react";
import type { BrandAssetAvailability } from "@/types/acaflow";
import { useAcaFlow } from "@/lib/demo-store";
import {
  buildDailyResolutionPlans,
  evaluateExamStress,
} from "@/lib/exam-engine";
import {
  EditorialButton,
  ExamStressMeter,
  StressBadge,
} from "@/components/ui/Primitives";
import { PomelliEditorialVisual } from "@/components/brand/PomelliEditorialVisual";
import { AcaflowLogo } from "@/components/brand/AcaflowLogo";
import { cn, formatShortDate } from "@/lib/utils";
import { BRAND_DNA } from "@/brand-dna.config";

export function LandingExperience({
  assets,
}: {
  assets: BrandAssetAvailability;
}) {
  const router = useRouter();
  const { state, seasonInfo, applyTemplatePreset, setReferenceDate } =
    useAcaFlow();
  const [simScenario, setSimScenario] = useState<"normal" | "midsem">("midsem");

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
      {/* Asymmetric Editorial Hero */}
      <section className="border-b border-hairline">
        <div className="mx-auto max-w-[1380px] px-4 py-12 sm:px-6 lg:px-8 lg:py-20">
          <div className="grid grid-cols-1 gap-10 lg:grid-cols-12 lg:gap-12">
            {/* Left Editorial Column (7 cols) */}
            <div className="flex flex-col justify-between lg:col-span-7">
              <div>
                {/* Animated Acaflow Brand Showcase + Edition Metadata */}
                <div className="mb-7 flex flex-col items-start gap-5 sm:flex-row sm:items-center">
                  <AcaflowLogo variant="showcase" size="sm" />
                  <div className="flex flex-col gap-2">
                    <span className="inline-flex w-fit items-center gap-2 rounded-sm border border-hairline bg-surface px-2.5 py-1 font-mono text-[10px] uppercase tracking-widest text-muted">
                      <span className="h-1.5 w-1.5 rounded-full bg-[#E85D2A]" />
                      {BRAND_DNA.edition}
                    </span>
                    <span className="font-mono text-[11px] text-muted">
                      IST · B.Tech / University / Competitive Exams
                    </span>
                  </div>
                </div>

                <h1 className="font-serif text-5xl leading-[1.02] tracking-tight text-foreground sm:text-6xl lg:text-[4.5rem]">
                  Keep your study streaks{" "}
                  <span className="italic text-[#E85D2A]">unbroken</span>{" "}
                  through Mid-Sems &amp; End-Sems.
                </h1>

                <p className="mt-6 max-w-xl text-base leading-relaxed text-muted sm:text-lg">
                  Most habit trackers break the week university exams start —
                  and go stale every January. AcaFlow reads your semester
                  calendar, auto-scales habits to{" "}
                  <span className="font-medium text-foreground">
                    Maintenance Mode
                  </span>{" "}
                  before exams, and automatically opens a fresh{" "}
                  <span className="font-medium text-foreground">
                    New Year Resolutions sprint every Jan–Mar
                  </span>{" "}
                  without manual yearly updates.
                </p>

                <div className="mt-8 flex flex-wrap items-center gap-3">
                  <Link href="/dashboard">
                    <EditorialButton variant="primary" size="lg">
                      <span>Launch Command Dashboard</span>
                      <ArrowRight className="h-4 w-4" />
                    </EditorialButton>
                  </Link>
                  <Link href="/calendar?upload=1">
                    <EditorialButton variant="outline" size="lg">
                      <FileUp className="h-4 w-4" />
                      <span>Upload College PDF</span>
                    </EditorialButton>
                  </Link>
                </div>
              </div>

              {/* Architectural Data Bar */}
              <div className="mt-12 grid grid-cols-1 gap-5 border-t border-hairline pt-6 sm:grid-cols-3 sm:gap-0">
                <div className="sm:pr-4">
                  <div className="font-mono text-2xl font-semibold tabular-mono text-foreground sm:text-3xl">
                    5-Day
                  </div>
                  <div className="mt-1 text-xs text-muted">
                    Predictive exam-stress horizon
                  </div>
                </div>
                <div className="border-t border-hairline pt-4 sm:border-l sm:border-t-0 sm:px-4 sm:pt-0">
                  <div className="whitespace-nowrap font-mono text-2xl font-semibold tabular-mono text-[#E85D2A] sm:text-3xl">
                    60m → 15m
                  </div>
                  <div className="mt-1 text-xs text-muted">
                    Auto Maintenance Mode shift
                  </div>
                </div>
                <div className="border-t border-hairline pt-4 sm:border-l sm:border-t-0 sm:pl-4 sm:pt-0">
                  <div className="font-mono text-2xl font-semibold tabular-mono text-[#2F6F5E] dark:text-[#5AB89F] sm:text-3xl">
                    Jan–Mar
                  </div>
                  <div className="mt-1 text-xs text-muted">
                    Auto-renewing New Year sprint
                  </div>
                </div>
              </div>
            </div>

            {/* Right Interactive Exam-Aware Simulator Column (5 cols) */}
            <div className="flex flex-col gap-5 lg:col-span-5">
              <div className="rounded-md border border-hairline bg-surface">
                {/* Simulator Header & Toggle */}
                <div className="border-b border-hairline p-4 sm:p-5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono text-[10px] uppercase tracking-widest text-muted">
                      LIVE EXAM-AWARE SIMULATOR
                    </span>
                    <span className="font-mono text-[11px] text-muted">
                      {formatShortDate(simDate)}, {y}
                    </span>
                  </div>

                  {/* Interactive Segmented Switch */}
                  <div
                    className="mt-3 grid grid-cols-2 rounded-md border border-hairline bg-background p-1"
                    role="tablist"
                    aria-label="Exam stress week simulator"
                  >
                    <button
                      type="button"
                      role="tab"
                      aria-selected={simScenario === "normal"}
                      onClick={() => setSimScenario("normal")}
                      className={cn(
                        "rounded-[4px] px-3 py-2 text-xs font-medium transition-colors",
                        simScenario === "normal"
                          ? "bg-[#2F6F5E] text-white"
                          : "text-muted hover:text-foreground"
                      )}
                    >
                      Normal Semester Week
                    </button>
                    <button
                      type="button"
                      role="tab"
                      aria-selected={simScenario === "midsem"}
                      onClick={() => setSimScenario("midsem")}
                      className={cn(
                        "rounded-[4px] px-3 py-2 text-xs font-medium transition-colors",
                        simScenario === "midsem"
                          ? "bg-[#E85D2A] text-white"
                          : "text-muted hover:text-foreground"
                      )}
                    >
                      Mid-Sem Exam Week
                    </button>
                  </div>
                </div>

                {/* Live Stress Meter + Morphing Resolution Targets */}
                <div className="space-y-5 p-4 sm:p-5">
                  <ExamStressMeter
                    scorePercent={simSnapshot.stressScorePercent}
                    maxStress={simSnapshot.maxStress}
                    totalStress={simSnapshot.totalStress}
                    mode={simSnapshot.mode}
                  />

                  <div
                    className={cn(
                      "rounded-md border px-3.5 py-2.5 text-xs leading-relaxed",
                      simSnapshot.mode === "maintenance"
                        ? "border-[#E85D2A]/35 bg-[#E85D2A]/10 text-foreground"
                        : "border-[#2F6F5E]/35 bg-[#2F6F5E]/10 text-foreground"
                    )}
                  >
                    <div className="flex items-start gap-2">
                      <ShieldCheck
                        className={cn(
                          "mt-0.5 h-4 w-4 shrink-0",
                          simSnapshot.mode === "maintenance"
                            ? "text-[#E85D2A]"
                            : "text-[#2F6F5E] dark:text-[#5AB89F]"
                        )}
                      />
                      <span>{simSnapshot.reason}</span>
                    </div>
                  </div>

                  {/* Animated Morphing Targets */}
                  <div className="space-y-2.5">
                    <div className="flex items-center justify-between font-mono text-[10px] uppercase tracking-wider text-muted">
                      <span>{seasonInfo.panelHeading}</span>
                      <span>
                        {simSnapshot.mode === "maintenance"
                          ? "Streak Protected"
                          : "Full Output"}
                      </span>
                    </div>

                    {simPlans.slice(0, 3).map((plan) => (
                      <motion.div
                        key={plan.resolution.id}
                        layout
                        className="flex items-center justify-between gap-3 rounded-md border border-hairline bg-background px-3.5 py-2.5"
                      >
                        <div className="min-w-0">
                          <div className="truncate text-sm font-medium text-foreground">
                            {plan.resolution.title}
                          </div>
                          <div className="mt-0.5 flex items-center gap-2 font-mono text-[11px] text-muted">
                            <span className="inline-flex items-center gap-1 text-[#E85D2A]">
                              <Flame className="h-3 w-3" />
                              {plan.resolution.current_streak}d streak
                            </span>
                            {plan.appliedMode === "maintenance" && (
                              <span className="text-[#2F6F5E] dark:text-[#5AB89F]">
                                · Saved {plan.savedMins}m for exam prep
                              </span>
                            )}
                          </div>
                        </div>

                        <AnimatePresence mode="popLayout" initial={false}>
                          <motion.div
                            key={`${plan.resolution.id}-${plan.appliedMode}`}
                            initial={{ opacity: 0, y: -4 }}
                            animate={{ opacity: 1, y: 0 }}
                            exit={{ opacity: 0, y: 4 }}
                            transition={{ duration: 0.16 }}
                            className="shrink-0 text-right"
                          >
                            <div
                              className={cn(
                                "font-mono text-base font-semibold tabular-mono",
                                plan.appliedMode === "maintenance"
                                  ? "text-[#E85D2A]"
                                  : "text-foreground"
                              )}
                            >
                              {plan.targetMins} min
                            </div>
                            <div className="font-mono text-[10px] uppercase text-muted">
                              {plan.appliedMode === "maintenance"
                                ? `was ${plan.resolution.normal_target_mins}m`
                                : "normal target"}
                            </div>
                          </motion.div>
                        </AnimatePresence>
                      </motion.div>
                    ))}
                  </div>

                  {simSnapshot.activeEvents.length > 0 && (
                    <div className="border-t border-hairline pt-3">
                      <div className="font-mono text-[10px] uppercase tracking-wider text-muted">
                        Detected inside 5-day scan window
                      </div>
                      <div className="mt-2 space-y-1.5">
                        {simSnapshot.activeEvents.slice(0, 2).map((evt) => (
                          <div
                            key={evt.id}
                            className="flex items-center justify-between gap-2 text-xs"
                          >
                            <span className="truncate text-foreground">
                              {evt.title}
                            </span>
                            <StressBadge weight={evt.stress_weight} compact />
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              </div>

              {/* Pomelli Editorial Artwork Plate */}
              <PomelliEditorialVisual
                assets={assets}
                mode={simSnapshot.mode}
                year={y}
              />
            </div>
          </div>
        </div>
      </section>

      {/* 30-Second Onboarding Selector */}
      <section className="border-b border-hairline bg-surface/40">
        <div className="mx-auto max-w-[1380px] px-4 py-14 sm:px-6 lg:px-8">
          <div className="mb-8 flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
            <div>
              <div className="font-mono text-[10px] uppercase tracking-widest text-[#E85D2A]">
                30-SECOND ONBOARDING
              </div>
              <h2 className="mt-2 font-serif text-3xl text-foreground sm:text-4xl">
                Import your semester calendar in one click.
              </h2>
            </div>
            <p className="max-w-md text-xs leading-relaxed text-muted">
              No manual yearly rebuilds. Parse your latest college PDF circular
              with Gemini, clone a batchmate&apos;s semester link, or start from
              an auto-synced Indian B.Tech / GATE template.
            </p>
          </div>

          <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
            {/* Option 1 */}
            <Link
              href="/calendar?upload=1"
              className="group flex flex-col justify-between rounded-md border border-hairline bg-surface p-6 transition-colors hover:border-[#E85D2A]/60"
            >
              <div>
                <div className="flex items-center justify-between">
                  <span className="font-mono text-xs text-muted">01</span>
                  <FileUp className="h-5 w-5 text-[#E85D2A]" />
                </div>
                <h3 className="mt-5 font-serif text-2xl text-foreground">
                  Upload College PDF
                </h3>
                <p className="mt-2 text-xs leading-relaxed text-muted">
                  Drop your AKTU, VTU, Mumbai Univ, or autonomous institute
                  academic circular PDF/image. Gemini extracts dates &amp;
                  stress weights into editable rows.
                </p>
              </div>
              <div className="mt-6 flex items-center gap-1.5 font-mono text-xs text-[#E85D2A] transition-transform group-hover:translate-x-1">
                <span>Open AI PDF Parser</span>
                <ArrowRight className="h-3.5 w-3.5" />
              </div>
            </Link>

            {/* Option 2 */}
            <Link
              href="/c/btech-sem2"
              className="group flex flex-col justify-between rounded-md border border-hairline bg-surface p-6 transition-colors hover:border-[#2F6F5E]/60"
            >
              <div>
                <div className="flex items-center justify-between">
                  <span className="font-mono text-xs text-muted">02</span>
                  <CopyCheck className="h-5 w-5 text-[#2F6F5E] dark:text-[#5AB89F]" />
                </div>
                <h3 className="mt-5 font-serif text-2xl text-foreground">
                  Clone a Batchmate&apos;s Link
                </h3>
                <p className="mt-2 text-xs leading-relaxed text-muted">
                  One CR uploads the semester calendar; the entire WhatsApp
                  group clones every Mid-Sem, Lab Viva, and Holiday atomically
                  from <code className="text-foreground">/c/btech-sem2</code>.
                </p>
              </div>
              <div className="mt-6 flex items-center gap-1.5 font-mono text-xs text-[#2F6F5E] dark:text-[#5AB89F] transition-transform group-hover:translate-x-1">
                <span>Preview &amp; Clone Semester</span>
                <ArrowRight className="h-3.5 w-3.5" />
              </div>
            </Link>

            {/* Option 3 */}
            <div className="flex flex-col justify-between rounded-md border border-hairline bg-surface p-6">
              <div>
                <div className="flex items-center justify-between">
                  <span className="font-mono text-xs text-muted">03</span>
                  <Sparkles className="h-5 w-5 text-foreground" />
                </div>
                <h3 className="mt-5 font-serif text-2xl text-foreground">
                  Start from {y} Template
                </h3>
                <p className="mt-2 text-xs leading-relaxed text-muted">
                  Pre-loaded with Indian academic exam windows, Holi/Diwali
                  breaks, and calibrated stress weights (0–5) that auto-sync
                  every year.
                </p>
              </div>
              <div className="mt-6 flex flex-wrap gap-2">
                <EditorialButton
                  variant="secondary"
                  size="sm"
                  onClick={() => handleStartTemplate("btech")}
                >
                  B.Tech / AKTU ({y})
                </EditorialButton>
                <EditorialButton
                  variant="outline"
                  size="sm"
                  onClick={() => handleStartTemplate("gate")}
                >
                  GATE / Competitive
                </EditorialButton>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Editorial Craft System Overview */}
      <section className="mx-auto max-w-[1380px] px-4 py-14 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 gap-8 md:grid-cols-3">
          <div className="border-t border-hairline pt-5">
            <CalendarDays className="h-5 w-5 text-[#E85D2A]" />
            <h3 className="mt-4 font-serif text-2xl">
              12-Month Stress Heatmap
            </h3>
            <p className="mt-2 text-xs leading-relaxed text-muted">
              Spot End-Sem crunch clusters across all 12 months before they
              ambush your placement prep. Export any schedule as RFC 5545{" "}
              <code>.ics</code> for Google or Apple Calendar.
            </p>
          </div>
          <div className="border-t border-hairline pt-5">
            <Layers className="h-5 w-5 text-[#2F6F5E] dark:text-[#5AB89F]" />
            <h3 className="mt-4 font-serif text-2xl">
              Auto-Annual Resolution Cycle
            </h3>
            <p className="mt-2 text-xs leading-relaxed text-muted">
              Every January through March, AcaFlow automatically opens a fresh
              New Year Resolutions sprint — then transitions seamlessly into
              exam-proof continuity for the rest of the year.
            </p>
          </div>
          <div className="border-t border-hairline pt-5">
            <BellRing className="h-5 w-5 text-foreground" />
            <h3 className="mt-4 font-serif text-2xl">
              2-Way Telegram IST Check-ins
            </h3>
            <p className="mt-2 text-xs leading-relaxed text-muted">
              Pair with a 10-minute deep-link — zero phone numbers needed. Tap{" "}
              <CheckCircle2 className="inline h-3.5 w-3.5 text-[#2F6F5E]" />{" "}
              Done or Shift Tomorrow straight from your lock screen.
            </p>
          </div>
        </div>
      </section>
    </div>
  );
}
