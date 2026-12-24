"use client";

import React, { Suspense, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import {
  Calendar as CalendarIcon,
  Check,
  ChevronLeft,
  ChevronRight,
  Copy,
  Download,
  Edit3,
  FileUp,
  GraduationCap,
  Grid3X3,
  List,
  Plus,
  Share2,
  Trash2,
} from "lucide-react";
import { useAcaFlow } from "@/lib/demo-store";
import { getSelectableAcademicYears } from "@/lib/academic-year";
import { ACADEMIC_TRACK_OPTIONS } from "@/lib/tracks";
import type { AcademicEvent, EventType, StressWeight } from "@/types/acaflow";
import {
  EditorialButton,
  EditorialModal,
  EventTypePill,
  StressBadge,
} from "@/components/ui/Primitives";
import { PdfUploadModal } from "@/components/calendar/PdfUploadModal";
import { TrackSelectorModal } from "@/components/profile/TrackSelectorModal";
import {
  cn,
  formatShortDate,
  getDefaultStressWeight,
} from "@/lib/utils";
import { getAppUrl } from "@/lib/app-url";

const MONTH_NAMES = [
  "January",
  "February",
  "March",
  "April",
  "May",
  "June",
  "July",
  "August",
  "September",
  "October",
  "November",
  "December",
];

const WEEKDAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];

const EVENT_TYPE_FILTERS: Array<{ value: EventType | "all"; label: string }> = [
  { value: "all", label: "All" },
  { value: "endsem", label: "End-Sem" },
  { value: "midsem", label: "Mid-Sem" },
  { value: "viva", label: "Lab Viva" },
  { value: "practical", label: "Practical" },
  { value: "assignment", label: "Assignment" },
  { value: "holiday", label: "Holiday" },
];

const QUICK_TRACK_CHIPS = ACADEMIC_TRACK_OPTIONS.filter((t) =>
  [
    "btech-cse",
    "btech-ece",
    "btech-me",
    "btech-ee",
    "btech-civil",
    "bca",
    "mca",
    "jee",
    "neet",
    "gate",
    "upsc",
    "ssc",
    "cat",
  ].includes(t.id)
);

function getDaysInMonth(year: number, monthIndex: number): number {
  return new Date(Date.UTC(year, monthIndex + 1, 0)).getUTCDate();
}

function getMondayStartOffset(year: number, monthIndex: number): number {
  const day = new Date(Date.UTC(year, monthIndex, 1)).getUTCDay();
  return (day + 6) % 7;
}

function toIsoDate(year: number, monthIndex: number, day: number): string {
  return `${year}-${String(monthIndex + 1).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
}

function CalendarPageContent() {
  const searchParams = useSearchParams();
  const {
    state,
    isAuthenticated,
    supabaseSyncing,
    stressSnapshot,
    setActiveYear,
    selectAcademicTrack,
    addEvent,
    updateEvent,
    deleteEvent,
    clearAllEvents,
    importParsedEvents,
    updateCalendarMeta,
  } = useAcaFlow();

  const year = state.activeYear;
  const yearOptions = useMemo(() => {
    const base = getSelectableAcademicYears();
    return base.includes(year) ? base : [...base, year].sort((a, b) => a - b);
  }, [year]);

  const [view, setView] = useState<"month" | "agenda" | "heatmap">("month");
  const [monthIndex, setMonthIndex] = useState<number>(2);
  const [filterType, setFilterType] = useState<EventType | "all">("all");

  const [uploadOpen, setUploadOpen] = useState(false);
  const [trackOpen, setTrackOpen] = useState(false);
  const [shareOpen, setShareOpen] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);
  const [toastMsg, setToastMsg] = useState<string>("");

  // Event Add / Edit Modal state
  const [editorOpen, setEditorOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [formTitle, setFormTitle] = useState("");
  const [formType, setFormType] = useState<EventType>("midsem");
  const [formStart, setFormStart] = useState(`${year}-03-29`);
  const [formEnd, setFormEnd] = useState(`${year}-04-02`);
  const [formStress, setFormStress] = useState<StressWeight>(4);
  const [formNotes, setFormNotes] = useState("");

  useEffect(() => {
    if (searchParams.get("upload") === "1") {
      setUploadOpen(true);
    }
  }, [searchParams]);

  const showToast = (msg: string) => {
    setToastMsg(msg);
    setTimeout(() => setToastMsg(""), 3500);
  };

  const filteredEvents = useMemo(() => {
    if (filterType === "all") return state.events;
    return state.events.filter((e) => e.event_type === filterType);
  }, [state.events, filterType]);

  const dayStressMap = useMemo(() => {
    const map = new Map<string, { maxStress: number; events: AcademicEvent[] }>();
    for (const evt of filteredEvents) {
      const startParts = evt.start_date.split("-").map(Number);
      const endParts = evt.end_date.split("-").map(Number);
      const cur = new Date(
        Date.UTC(
          startParts[0] ?? year,
          (startParts[1] ?? 1) - 1,
          startParts[2] ?? 1
        )
      );
      const end = new Date(
        Date.UTC(endParts[0] ?? year, (endParts[1] ?? 1) - 1, endParts[2] ?? 1)
      );
      let guard = 0;
      while (cur <= end && guard < 60) {
        const iso = toIsoDate(
          cur.getUTCFullYear(),
          cur.getUTCMonth(),
          cur.getUTCDate()
        );
        const existing = map.get(iso) ?? { maxStress: 0, events: [] };
        existing.events.push(evt);
        if (evt.stress_weight > existing.maxStress) {
          existing.maxStress = evt.stress_weight;
        }
        map.set(iso, existing);
        cur.setUTCDate(cur.getUTCDate() + 1);
        guard++;
      }
    }
    return map;
  }, [filteredEvents, year]);

  const openNewEventModal = (defaultDate?: string) => {
    setEditingId(null);
    setFormTitle("");
    setFormType("midsem");
    const d = defaultDate || toIsoDate(year, monthIndex, 15);
    setFormStart(d);
    setFormEnd(d);
    setFormStress(4);
    setFormNotes("");
    setEditorOpen(true);
  };

  const openEditEventModal = (evt: AcademicEvent) => {
    setEditingId(evt.id);
    setFormTitle(evt.title);
    setFormType(evt.event_type);
    setFormStart(evt.start_date);
    setFormEnd(evt.end_date);
    setFormStress(evt.stress_weight);
    setFormNotes(evt.notes || "");
    setEditorOpen(true);
  };

  const handleSaveEvent = (e: React.FormEvent) => {
    e.preventDefault();
    if (!formTitle.trim()) return;
    const safeEnd = formEnd >= formStart ? formEnd : formStart;
    if (editingId) {
      updateEvent(editingId, {
        title: formTitle.trim(),
        event_type: formType,
        start_date: formStart,
        end_date: safeEnd,
        stress_weight: formStress,
        notes: formNotes.trim() || undefined,
      });
      showToast("Milestone updated.");
    } else {
      addEvent({
        title: formTitle.trim(),
        event_type: formType,
        start_date: formStart,
        end_date: safeEnd,
        stress_weight: formStress,
        notes: formNotes.trim() || undefined,
      });
      showToast(`Added milestone to your ${year} calendar.`);
    }
    setEditorOpen(false);
  };

  const handleExportIcs = async () => {
    const res = await fetch("/api/calendar/export.ics", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        title: state.calendar.title,
        events: state.events,
      }),
    });
    const blob = await res.blob();
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${state.calendar.share_slug || "acaflow"}-${year}.ics`;
    a.click();
    URL.revokeObjectURL(url);
    showToast("Exported RFC 5545 .ics calendar file.");
  };

  const shareUrl = `${getAppUrl()}/c/${state.calendar.share_slug}`;

  const handleCopyShareLink = async () => {
    try {
      await navigator.clipboard.writeText(shareUrl);
      setCopiedLink(true);
      setTimeout(() => setCopiedLink(false), 2000);
    } catch {
      // ignore
    }
  };

  const daysInCurrentMonth = getDaysInMonth(year, monthIndex);
  const startOffset = getMondayStartOffset(year, monthIndex);

  const trackDisplay =
    state.user.institution &&
    state.user.institution !== "Select your branch or exam"
      ? state.user.institution
      : "Choose your branch or exam";

  const hasEvents = state.events.length > 0;

  return (
    <div className="mx-auto max-w-[1380px] px-4 py-8 sm:px-6 lg:px-8">
      {/* Dynamic Branch/Exam Header */}
      <div className="flex flex-col justify-between gap-5 border-b border-hairline pb-6 lg:flex-row lg:items-end">
        <div>
          <div className="flex flex-wrap items-center gap-2 font-mono text-[11px] uppercase tracking-widest text-muted">
            <span>{year} Calendar</span>
            <span>·</span>
            <button
              type="button"
              onClick={() => setTrackOpen(true)}
              className="inline-flex items-center gap-1.5 rounded-full border border-hairline bg-surface px-2.5 py-0.5 text-[10px] text-foreground transition-colors hover:border-[#E85D2A]/60"
            >
              <GraduationCap className="h-3 w-3 text-[#5AB89F]" />
              <span>{trackDisplay}</span>
            </button>
          </div>
          <h1 className="mt-2 font-serif text-4xl text-foreground sm:text-5xl">
            {state.calendar.title}
          </h1>
          <div className="mt-2 flex flex-wrap items-center gap-3 text-xs text-muted">
            <span>
              {supabaseSyncing
                ? "Syncing your calendar..."
                : hasEvents
                  ? `${state.events.length} scheduled milestones · Stress weights 0–5 drive Exam Focus Mode automatically.`
                  : "No events scheduled yet — upload your date sheet PDF or add your first exam."}
            </span>
            {!isAuthenticated && hasEvents && (
              <button
                type="button"
                onClick={clearAllEvents}
                className="font-mono text-[11px] text-muted underline underline-offset-4 hover:text-foreground"
              >
                Clear sample
              </button>
            )}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <span
            className={cn(
              "inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 font-mono text-[10px] uppercase tracking-wider",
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
              ? "Exam Focus Mode"
              : "Normal Pace"}
          </span>

          <select
            value={year}
            onChange={(e) => setActiveYear(Number(e.target.value))}
            aria-label="Select academic year"
            className="h-8 rounded-lg border border-hairline bg-surface px-2.5 font-mono text-xs text-foreground"
          >
            {yearOptions.map((yr) => (
              <option key={yr} value={yr}>
                {yr}
              </option>
            ))}
          </select>

          <EditorialButton
            variant="primary"
            size="sm"
            onClick={() => openNewEventModal()}
          >
            <Plus className="h-3.5 w-3.5" />
            Add Event
          </EditorialButton>
          <EditorialButton
            variant="secondary"
            size="sm"
            onClick={() => setUploadOpen(true)}
          >
            <FileUp className="h-3.5 w-3.5" />
            Upload PDF
          </EditorialButton>
          {hasEvents && (
            <>
              <EditorialButton
                variant="outline"
                size="sm"
                onClick={() => void handleExportIcs()}
              >
                <Download className="h-3.5 w-3.5" />
                Export .ICS
              </EditorialButton>
              <EditorialButton
                variant="outline"
                size="sm"
                onClick={() => setShareOpen(true)}
              >
                <Share2 className="h-3.5 w-3.5" />
                Share Link
              </EditorialButton>
            </>
          )}
        </div>
      </div>

      {toastMsg && (
        <div className="mt-4 rounded-md border border-[#2F6F5E]/40 bg-[#2F6F5E]/10 px-4 py-2.5 font-mono text-xs text-foreground">
          {toastMsg}
        </div>
      )}

      {/* CLEAN EMPTY STATE (Shown whenever a user has no events yet — zero fake demo milestones) */}
      {!hasEvents && !supabaseSyncing ? (
        <div className="mt-8 rounded-2xl border border-hairline bg-surface/60 p-8 sm:p-12">
          <div className="mx-auto max-w-2xl text-center">
            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl border border-hairline bg-background">
              <CalendarIcon className="h-5 w-5 text-[#E85D2A]" />
            </div>
            <h2 className="mt-5 font-serif text-3xl text-foreground sm:text-4xl">
              Your {year} calendar is clean &amp; ready.
            </h2>
            <p className="mt-2.5 text-sm text-muted">
              Pick your branch or competitive exam below, then upload your
              syllabus / date sheet PDF or add milestones manually.
            </p>

            {/* Primary Empty-State CTAs */}
            <div className="mt-7 flex flex-wrap items-center justify-center gap-3">
              <EditorialButton
                variant="primary"
                size="lg"
                onClick={() => setUploadOpen(true)}
              >
                <FileUp className="h-4 w-4" />
                Upload Syllabus / Date Sheet PDF
              </EditorialButton>
              <EditorialButton
                variant="outline"
                size="lg"
                onClick={() => openNewEventModal()}
              >
                <Plus className="h-4 w-4" />
                Add Event
              </EditorialButton>
            </div>

            {/* Quick Branch / Competitive Exam Track Picker */}
            <div className="mt-10 border-t border-hairline pt-7 text-left">
              <div className="mb-3 flex items-center justify-between">
                <span className="font-mono text-[10px] uppercase tracking-widest text-muted">
                  Select Your Branch or Competitive Exam
                </span>
                <button
                  type="button"
                  onClick={() => setTrackOpen(true)}
                  className="font-mono text-[11px] text-[#E85D2A] hover:underline"
                >
                  All tracks / Custom →
                </button>
              </div>
              <div className="flex flex-wrap gap-2">
                {QUICK_TRACK_CHIPS.map((track) => {
                  const active = state.user.institution.startsWith(track.label);
                  return (
                    <button
                      key={track.id}
                      type="button"
                      onClick={() => {
                        selectAcademicTrack(track.label);
                        showToast(`Track set to ${track.label}.`);
                      }}
                      className={cn(
                        "rounded-full border px-3 py-1.5 font-mono text-[11px] transition-colors",
                        active
                          ? "border-[#E85D2A] bg-[#E85D2A]/15 text-[#E85D2A]"
                          : "border-hairline bg-background text-muted hover:border-foreground/30 hover:text-foreground"
                      )}
                    >
                      {track.label}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        </div>
      ) : (
        <>
          {/* View Switcher & Category Filter Bar */}
          <div className="mt-6 flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
            <div className="inline-flex rounded-md border border-hairline bg-surface p-1">
              {[
                { id: "month", label: "Month", icon: CalendarIcon },
                { id: "agenda", label: "Agenda", icon: List },
                { id: "heatmap", label: "12-Month Heatmap", icon: Grid3X3 },
              ].map((tab) => {
                const Icon = tab.icon;
                const active = view === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() =>
                      setView(tab.id as "month" | "agenda" | "heatmap")
                    }
                    className={cn(
                      "inline-flex items-center gap-1.5 rounded-[4px] px-3 py-1.5 text-xs font-medium transition-colors",
                      active
                        ? "bg-foreground text-background"
                        : "text-muted hover:text-foreground"
                    )}
                  >
                    <Icon className="h-3.5 w-3.5" />
                    {tab.label}
                  </button>
                );
              })}
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              {EVENT_TYPE_FILTERS.map((f) => (
                <button
                  key={f.value}
                  type="button"
                  onClick={() => setFilterType(f.value)}
                  className={cn(
                    "rounded-sm border px-2.5 py-1 font-mono text-[11px] transition-colors",
                    filterType === f.value
                      ? "border-[#E85D2A] bg-[#E85D2A]/12 text-[#E85D2A]"
                      : "border-hairline bg-surface text-muted hover:text-foreground"
                  )}
                >
                  {f.label}
                </button>
              ))}
            </div>
          </div>

          {/* VIEW 1: MONTH GRID */}
          {view === "month" && (
            <div className="mt-6 overflow-hidden rounded-md border border-hairline bg-surface">
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-hairline px-5 py-3.5">
                <div className="flex flex-wrap items-baseline gap-2.5">
                  <h2 className="whitespace-nowrap font-serif text-2xl text-foreground">
                    {MONTH_NAMES[monthIndex]} {year}
                  </h2>
                  <span className="font-mono text-xs text-muted">
                    IST · Tap any day to add
                  </span>
                </div>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    aria-label="Previous month"
                    onClick={() => setMonthIndex((m) => (m === 0 ? 11 : m - 1))}
                    className="rounded border border-hairline p-1.5 text-muted hover:bg-surface-subtle hover:text-foreground"
                  >
                    <ChevronLeft className="h-4 w-4" />
                  </button>
                  <select
                    value={monthIndex}
                    onChange={(e) => setMonthIndex(Number(e.target.value))}
                    aria-label={`Select month of ${year}`}
                    className="rounded border border-hairline bg-background px-2.5 py-1 font-mono text-xs text-foreground"
                  >
                    {MONTH_NAMES.map((name, idx) => (
                      <option key={name} value={idx}>
                        {name} {year}
                      </option>
                    ))}
                  </select>
                  <button
                    type="button"
                    aria-label="Next month"
                    onClick={() => setMonthIndex((m) => (m === 11 ? 0 : m + 1))}
                    className="rounded border border-hairline p-1.5 text-muted hover:bg-surface-subtle hover:text-foreground"
                  >
                    <ChevronRight className="h-4 w-4" />
                  </button>
                </div>
              </div>

              <div className="overflow-x-auto">
                <div className="min-w-[680px]">
                  <div className="grid grid-cols-7 border-b border-hairline bg-surface-subtle/50">
                    {WEEKDAYS.map((day) => (
                      <div
                        key={day}
                        className="border-r border-hairline px-3 py-2 font-mono text-[10px] uppercase tracking-widest text-muted last:border-r-0"
                      >
                        {day}
                      </div>
                    ))}
                  </div>

                  <div className="grid grid-cols-7">
                    {Array.from({ length: startOffset }).map((_, idx) => (
                      <div
                        key={`empty-${idx}`}
                        className="min-h-[108px] border-b border-r border-hairline bg-background/40"
                      />
                    ))}

                    {Array.from({ length: daysInCurrentMonth }).map((_, idx) => {
                      const dayNum = idx + 1;
                      const iso = toIsoDate(year, monthIndex, dayNum);
                      const cell = dayStressMap.get(iso);
                      const isRefDate = iso === state.referenceDate;

                      return (
                        <div
                          key={iso}
                          onClick={() => openNewEventModal(iso)}
                          className={cn(
                            "group min-h-[108px] cursor-pointer border-b border-r border-hairline p-2 transition-colors hover:bg-surface-subtle/50",
                            isRefDate && "bg-[#E85D2A]/8"
                          )}
                        >
                          <div className="flex items-center justify-between">
                            <span
                              className={cn(
                                "font-mono text-xs tabular-mono",
                                isRefDate
                                  ? "rounded bg-[#E85D2A] px-1.5 py-0.5 text-white"
                                  : "text-muted group-hover:text-foreground"
                              )}
                            >
                              {String(dayNum).padStart(2, "0")}
                            </span>
                            {cell && cell.maxStress > 0 && (
                              <StressBadge weight={cell.maxStress} compact />
                            )}
                          </div>

                          <div className="mt-1.5 space-y-1">
                            {cell?.events.slice(0, 2).map((evt) => (
                              <button
                                key={evt.id}
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  openEditEventModal(evt);
                                }}
                                className={cn(
                                  "block w-full truncate rounded-sm border px-1.5 py-0.5 text-left text-[11px] font-medium transition-colors",
                                  evt.stress_weight >= 4
                                    ? "border-[#E85D2A]/40 bg-[#E85D2A]/12 text-foreground"
                                    : evt.stress_weight === 0
                                      ? "border-[#2F6F5E]/40 bg-[#2F6F5E]/12 text-foreground"
                                      : "border-hairline bg-background text-foreground"
                                )}
                              >
                                {evt.title}
                              </button>
                            ))}
                            {cell && cell.events.length > 2 && (
                              <div className="font-mono text-[10px] text-muted">
                                +{cell.events.length - 2} more
                              </div>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* VIEW 2: AGENDA TIMELINE TABLE */}
          {view === "agenda" && (
            <div className="mt-6 overflow-hidden rounded-md border border-hairline bg-surface">
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead className="border-b border-hairline bg-surface-subtle/50 font-mono text-[10px] uppercase tracking-widest text-muted">
                    <tr>
                      <th className="px-5 py-3">Dates ({year})</th>
                      <th className="px-5 py-3">Milestone</th>
                      <th className="px-5 py-3">Category</th>
                      <th className="px-5 py-3">Stress</th>
                      <th className="px-5 py-3 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-hairline">
                    {filteredEvents.length === 0 ? (
                      <tr>
                        <td
                          colSpan={5}
                          className="px-5 py-10 text-center text-xs text-muted"
                        >
                          No milestones match the selected category filter.
                        </td>
                      </tr>
                    ) : (
                      filteredEvents.map((evt) => (
                        <tr
                          key={evt.id}
                          className="transition-colors hover:bg-surface-subtle/40"
                        >
                          <td className="whitespace-nowrap px-5 py-3.5 font-mono text-xs text-muted">
                            {formatShortDate(evt.start_date)}
                            {evt.end_date !== evt.start_date
                              ? ` – ${formatShortDate(evt.end_date)}`
                              : ""}
                          </td>
                          <td className="px-5 py-3.5">
                            <div className="font-medium text-foreground">
                              {evt.title}
                            </div>
                            {evt.notes && (
                              <div className="mt-0.5 text-xs text-muted">
                                {evt.notes}
                              </div>
                            )}
                          </td>
                          <td className="whitespace-nowrap px-5 py-3.5">
                            <EventTypePill eventType={evt.event_type} />
                          </td>
                          <td className="whitespace-nowrap px-5 py-3.5">
                            <StressBadge weight={evt.stress_weight} />
                          </td>
                          <td className="whitespace-nowrap px-5 py-3.5 text-right">
                            <div className="inline-flex items-center gap-1">
                              <button
                                type="button"
                                onClick={() => openEditEventModal(evt)}
                                aria-label={`Edit ${evt.title}`}
                                className="rounded border border-hairline p-1.5 text-muted hover:bg-surface-subtle hover:text-foreground"
                              >
                                <Edit3 className="h-3.5 w-3.5" />
                              </button>
                              <button
                                type="button"
                                onClick={() => deleteEvent(evt.id)}
                                aria-label={`Delete ${evt.title}`}
                                className="rounded border border-hairline p-1.5 text-muted hover:bg-surface-subtle hover:text-[#D6453A]"
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                              </button>
                            </div>
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* VIEW 3: 12-MONTH STRESS HEATMAP */}
          {view === "heatmap" && (
            <div className="mt-6 space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-md border border-hairline bg-surface px-5 py-3.5">
                <div>
                  <h2 className="font-serif text-2xl text-foreground">
                    {year} Annual Stress Atlas (Jan – Dec)
                  </h2>
                  <p className="text-xs text-muted">
                    Every day colored by peak stress weight. Click any month to
                    open its grid.
                  </p>
                </div>
                <div className="flex items-center gap-2 font-mono text-[10px] text-muted">
                  <span>Holiday / Free</span>
                  <span className="h-3 w-3 rounded-[2px] bg-[#2F6F5E]/40" />
                  <span className="h-3 w-3 rounded-[2px] border border-hairline bg-surface-subtle" />
                  <span className="h-3 w-3 rounded-[2px] bg-[#C88A2B]/65" />
                  <span className="h-3 w-3 rounded-[2px] bg-[#E85D2A]/85" />
                  <span className="h-3 w-3 rounded-[2px] bg-[#D6453A]" />
                  <span>Exam Peak (S5)</span>
                </div>
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
                {MONTH_NAMES.map((mName, mIdx) => {
                  const totalDays = getDaysInMonth(year, mIdx);
                  const offset = getMondayStartOffset(year, mIdx);
                  const prefix = `${year}-${String(mIdx + 1).padStart(2, "0")}`;
                  const monthEvents = filteredEvents.filter(
                    (e) =>
                      e.start_date.startsWith(prefix) ||
                      e.end_date.startsWith(prefix)
                  );
                  const peak = monthEvents.reduce(
                    (acc, e) => Math.max(acc, e.stress_weight),
                    0
                  );

                  return (
                    <button
                      key={mName}
                      type="button"
                      onClick={() => {
                        setMonthIndex(mIdx);
                        setView("month");
                      }}
                      className="rounded-md border border-hairline bg-surface p-4 text-left transition-colors hover:border-[#E85D2A]/50"
                    >
                      <div className="mb-3 flex items-center justify-between">
                        <span className="font-serif text-xl text-foreground">
                          {mName}
                        </span>
                        <span className="font-mono text-[10px] text-muted">
                          {monthEvents.length} evt · peak S{peak}
                        </span>
                      </div>

                      <div className="grid grid-cols-7 gap-1">
                        {Array.from({ length: offset }).map((_, i) => (
                          <div key={`o-${i}`} className="aspect-square" />
                        ))}
                        {Array.from({ length: totalDays }).map((_, i) => {
                          const d = i + 1;
                          const iso = toIsoDate(year, mIdx, d);
                          const cell = dayStressMap.get(iso);
                          const w = cell?.maxStress ?? -1;
                          const bg =
                            w >= 5
                              ? "bg-[#D6453A]"
                              : w === 4
                                ? "bg-[#E85D2A]"
                                : w === 3
                                  ? "bg-[#C88A2B]"
                                  : w >= 1
                                    ? "bg-foreground/35"
                                    : w === 0
                                      ? "bg-[#2F6F5E]/70"
                                      : "bg-surface-subtle";
                          return (
                            <div
                              key={iso}
                              title={
                                cell
                                  ? `${iso}: ${cell.events.map((e) => e.title).join(", ")}`
                                  : iso
                              }
                              className={cn("aspect-square rounded-[2px]", bg)}
                            />
                          );
                        })}
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </>
      )}

      {/* Branch / Competitive Exam Track Selector Modal */}
      <TrackSelectorModal
        open={trackOpen}
        onClose={() => setTrackOpen(false)}
        currentTrack={state.user.institution}
        onSelect={(track, inst) => {
          selectAcademicTrack(track, inst);
          showToast(
            `Updated track to ${inst ? `${track} · ${inst}` : track}.`
          );
        }}
      />

      {/* Add / Edit Event Modal */}
      <EditorialModal
        open={editorOpen}
        onClose={() => setEditorOpen(false)}
        title={editingId ? "Edit Academic Milestone" : `Add ${year} Milestone`}
        subtitle="Weights >= 4 automatically activate Exam Focus Mode 5 days prior."
        maxWidth="max-w-lg"
      >
        <form onSubmit={handleSaveEvent} className="space-y-4">
          <div>
            <label className="block font-mono text-[11px] uppercase tracking-wider text-muted">
              Title
            </label>
            <input
              required
              value={formTitle}
              onChange={(e) => setFormTitle(e.target.value)}
              placeholder="e.g., Mid-Sem Exam, JEE Mock Test, Lab Viva"
              className="mt-1.5 w-full rounded-md border border-hairline bg-background px-3 py-2 text-sm text-foreground focus:border-[#E85D2A] focus:outline-none"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block font-mono text-[11px] uppercase tracking-wider text-muted">
                Event Category
              </label>
              <select
                value={formType}
                onChange={(e) => {
                  const next = e.target.value as EventType;
                  setFormType(next);
                  setFormStress(getDefaultStressWeight(next));
                }}
                className="mt-1.5 w-full rounded-md border border-hairline bg-background px-3 py-2 text-sm text-foreground"
              >
                <option value="holiday">Holiday (0)</option>
                <option value="assignment">Assignment (2)</option>
                <option value="viva">Lab Viva (3)</option>
                <option value="practical">Practical (3)</option>
                <option value="midsem">Mid-Sem / Mock (4)</option>
                <option value="exam">Exam (5)</option>
                <option value="endsem">End-Sem / Final (5)</option>
              </select>
            </div>

            <div>
              <label className="block font-mono text-[11px] uppercase tracking-wider text-muted">
                Stress Weight (0–5)
              </label>
              <div className="mt-1.5 grid grid-cols-6 gap-1">
                {([0, 1, 2, 3, 4, 5] as StressWeight[]).map((w) => (
                  <button
                    key={w}
                    type="button"
                    onClick={() => setFormStress(w)}
                    className={cn(
                      "rounded border py-2 font-mono text-xs font-medium",
                      formStress === w
                        ? "border-[#E85D2A] bg-[#E85D2A] text-white"
                        : "border-hairline bg-background text-muted hover:text-foreground"
                    )}
                  >
                    {w}
                  </button>
                ))}
              </div>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block font-mono text-[11px] uppercase tracking-wider text-muted">
                Start Date
              </label>
              <input
                type="date"
                required
                value={formStart}
                onChange={(e) => {
                  setFormStart(e.target.value);
                  if (formEnd < e.target.value) setFormEnd(e.target.value);
                }}
                className="mt-1.5 w-full rounded-md border border-hairline bg-background px-3 py-2 font-mono text-xs text-foreground"
              />
            </div>
            <div>
              <label className="block font-mono text-[11px] uppercase tracking-wider text-muted">
                End Date
              </label>
              <input
                type="date"
                required
                value={formEnd}
                onChange={(e) => setFormEnd(e.target.value)}
                className="mt-1.5 w-full rounded-md border border-hairline bg-background px-3 py-2 font-mono text-xs text-foreground"
              />
            </div>
          </div>

          <div>
            <label className="block font-mono text-[11px] uppercase tracking-wider text-muted">
              Notes (Optional)
            </label>
            <textarea
              rows={2}
              value={formNotes}
              onChange={(e) => setFormNotes(e.target.value)}
              placeholder="Syllabus scope, admit card reminder, or shift notes..."
              className="mt-1.5 w-full rounded-md border border-hairline bg-background px-3 py-2 text-sm text-foreground focus:border-[#E85D2A] focus:outline-none"
            />
          </div>

          <div className="flex items-center justify-between border-t border-hairline pt-4">
            {editingId ? (
              <button
                type="button"
                onClick={() => {
                  deleteEvent(editingId);
                  setEditorOpen(false);
                  showToast("Milestone removed.");
                }}
                className="text-xs font-medium text-[#D6453A] hover:underline"
              >
                Delete Milestone
              </button>
            ) : (
              <span />
            )}
            <div className="flex items-center gap-2">
              <EditorialButton
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setEditorOpen(false)}
              >
                Cancel
              </EditorialButton>
              <EditorialButton type="submit" variant="primary" size="sm">
                {editingId ? "Save Changes" : `Add to ${year} Calendar`}
              </EditorialButton>
            </div>
          </div>
        </form>
      </EditorialModal>

      {/* AI Syllabus / Date Sheet PDF Parser Modal */}
      <PdfUploadModal
        open={uploadOpen}
        onClose={() => setUploadOpen(false)}
        activeYear={year}
        onImport={(rows) => {
          const count = importParsedEvents(rows);
          showToast(`Imported ${count} milestones from PDF.`);
        }}
      />

      {/* Shareable Viral Link Modal */}
      <EditorialModal
        open={shareOpen}
        onClose={() => setShareOpen(false)}
        title="Share Calendar with Peers"
        subtitle="Share this link so classmates or study partners can clone your exam schedule in one click."
        maxWidth="max-w-lg"
      >
        <div className="space-y-4">
          <div className="flex items-center justify-between rounded-md border border-hairline bg-background p-3.5">
            <div>
              <div className="text-sm font-medium text-foreground">
                Public Clone Link
              </div>
              <div className="text-xs text-muted">
                Anyone with the slug can preview &amp; clone events.
              </div>
            </div>
            <input
              type="checkbox"
              checked={state.calendar.is_public}
              onChange={(e) =>
                updateCalendarMeta({ is_public: e.target.checked })
              }
              className="h-4 w-4 accent-[#E85D2A]"
              aria-label="Toggle public share link"
            />
          </div>

          <div className="flex items-center gap-2">
            <input
              readOnly
              value={shareUrl}
              className="w-full rounded-md border border-hairline bg-background px-3 py-2 font-mono text-xs text-foreground"
            />
            <EditorialButton
              type="button"
              variant="primary"
              size="sm"
              onClick={() => void handleCopyShareLink()}
            >
              {copiedLink ? (
                <>
                  <Check className="h-3.5 w-3.5" /> Copied
                </>
              ) : (
                <>
                  <Copy className="h-3.5 w-3.5" /> Copy
                </>
              )}
            </EditorialButton>
          </div>

          <div className="flex items-center justify-between border-t border-hairline pt-4">
            <span className="font-mono text-[11px] text-muted">
              Slug: /c/{state.calendar.share_slug}
            </span>
            <Link href={`/c/${state.calendar.share_slug}`}>
              <EditorialButton variant="outline" size="sm">
                Open Public Preview →
              </EditorialButton>
            </Link>
          </div>
        </div>
      </EditorialModal>
    </div>
  );
}

export default function CalendarPage() {
  return (
    <Suspense
      fallback={
        <div className="mx-auto max-w-[1380px] px-4 py-12 font-mono text-xs text-muted">
          Loading Academic Calendar...
        </div>
      }
    >
      <CalendarPageContent />
    </Suspense>
  );
}
