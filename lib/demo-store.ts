"use client";

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from "react";
import type {
  AcademicCalendar,
  AcademicEvent,
  CheckinLog,
  CheckinStatus,
  DailyResolutionPlan,
  ExamStressSnapshot,
  KanbanColumnId,
  KanbanTask,
  NotificationLog,
  ParsedCalendarEvent,
  Resolution,
  UserProfile,
} from "@/types/acaflow";
import {
  buildBtechEventsForYear,
  buildDefaultCalendar,
  buildDefaultUserProfile,
  buildGateEventsForYear,
  buildSeedCheckinLogs,
  buildSeedKanbanTasks,
  buildSeedNotificationLogs,
  buildSeedResolutions,
  DEMO_CALENDAR_ID,
  DEMO_USER_ID,
  resolvePublicCalendarBySlug,
} from "@/lib/seed-data";
import {
  getActiveAcademicYear,
  getResolutionSeasonForDate,
  shiftDateToYear,
  type ResolutionSeasonInfo,
} from "@/lib/academic-year";
import {
  buildDailyResolutionPlans,
  evaluateExamStress,
} from "@/lib/exam-engine";
import { generateId } from "@/lib/utils";

const STORAGE_KEY = "acaflow_evergreen_workspace_v2";

export interface AcaFlowWorkspaceState {
  activeYear: number;
  user: UserProfile;
  calendar: AcademicCalendar;
  events: AcademicEvent[];
  resolutions: Resolution[];
  checkinLogs: CheckinLog[];
  notificationLogs: NotificationLog[];
  kanbanTasks: KanbanTask[];
  referenceDate: string; // YYYY-MM-DD
  theme: "dark" | "light";
}

function getInitialWorkspaceState(): AcaFlowWorkspaceState {
  const year = getActiveAcademicYear();
  return {
    activeYear: year,
    user: buildDefaultUserProfile(year),
    calendar: buildDefaultCalendar(year),
    events: buildBtechEventsForYear(year),
    resolutions: buildSeedResolutions(year),
    checkinLogs: buildSeedCheckinLogs(year),
    notificationLogs: buildSeedNotificationLogs(year),
    kanbanTasks: buildSeedKanbanTasks(year),
    // Start inside Q1 (Jan-Mar) of the active year so the New Year Resolution Season & Mid-Sem alert are immediately visible
    referenceDate: `${year}-03-25`,
    theme: "dark",
  };
}

interface AcaFlowContextValue {
  state: AcaFlowWorkspaceState;
  hydrated: boolean;
  stressSnapshot: ExamStressSnapshot;
  dailyPlans: DailyResolutionPlan[];
  seasonInfo: ResolutionSeasonInfo;
  setTheme: (theme: "dark" | "light") => void;
  toggleTheme: () => void;
  setActiveYear: (year: number) => void;
  setReferenceDate: (dateStr: string) => void;
  updateUserProfile: (patch: Partial<UserProfile>) => void;
  updateCalendarMeta: (patch: Partial<AcademicCalendar>) => void;
  addEvent: (evt: Omit<AcademicEvent, "id" | "calendar_id">) => AcademicEvent;
  updateEvent: (id: string, patch: Partial<AcademicEvent>) => void;
  deleteEvent: (id: string) => void;
  importParsedEvents: (rows: ParsedCalendarEvent[]) => number;
  applyTemplatePreset: (preset: "btech" | "gate") => void;
  cloneSharedCalendar: (slug: string) => {
    ok: boolean;
    count: number;
    title?: string;
  };
  addResolution: (
    input: Pick<
      Resolution,
      "title" | "category" | "normal_target_mins" | "maintenance_target_mins"
    >
  ) => Resolution;
  deleteResolution: (id: string) => void;
  recordCheckin: (
    resolutionId: string,
    status: Exclude<CheckinStatus, "pending">,
    dateStr?: string
  ) => { log: CheckinLog; newStreak: number };
  addKanbanTask: (task: Omit<KanbanTask, "id">) => KanbanTask;
  moveKanbanTask: (taskId: string, column: KanbanColumnId) => void;
  deleteKanbanTask: (taskId: string) => void;
  appendNotificationLog: (log: Omit<NotificationLog, "id">) => void;
  resetDemoWorkspace: () => void;
}

const AcaFlowContext = createContext<AcaFlowContextValue | null>(null);

export function AcaFlowProvider({ children }: { children: React.ReactNode }) {
  const [state, setState] = useState<AcaFlowWorkspaceState>(
    getInitialWorkspaceState
  );
  const [hydrated, setHydrated] = useState(false);

  // Hydrate from localStorage safely on client mount
  useEffect(() => {
    try {
      const raw = window.localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as Partial<AcaFlowWorkspaceState>;
        setState((prev) => ({
          ...prev,
          ...parsed,
          activeYear:
            typeof parsed.activeYear === "number"
              ? parsed.activeYear
              : prev.activeYear,
          user: { ...prev.user, ...(parsed.user ?? {}) },
          calendar: { ...prev.calendar, ...(parsed.calendar ?? {}) },
          events: Array.isArray(parsed.events) ? parsed.events : prev.events,
          resolutions: Array.isArray(parsed.resolutions)
            ? parsed.resolutions
            : prev.resolutions,
          checkinLogs: Array.isArray(parsed.checkinLogs)
            ? parsed.checkinLogs
            : prev.checkinLogs,
          notificationLogs: Array.isArray(parsed.notificationLogs)
            ? parsed.notificationLogs
            : prev.notificationLogs,
          kanbanTasks: Array.isArray(parsed.kanbanTasks)
            ? parsed.kanbanTasks
            : prev.kanbanTasks,
          referenceDate: parsed.referenceDate || prev.referenceDate,
          theme: parsed.theme === "light" ? "light" : "dark",
        }));
      }
    } catch {
      // Ignore corrupt storage
    } finally {
      setHydrated(true);
    }
  }, []);

  // Persist to localStorage & sync document dark class
  useEffect(() => {
    if (!hydrated) return;
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      // Quota or private browsing
    }
    const root = document.documentElement;
    if (state.theme === "dark") {
      root.classList.add("dark");
    } else {
      root.classList.remove("dark");
    }
  }, [state, hydrated]);

  const stressSnapshot = useMemo(
    () => evaluateExamStress(state.events, state.referenceDate),
    [state.events, state.referenceDate]
  );

  const dailyPlans = useMemo(
    () => buildDailyResolutionPlans(state.resolutions, stressSnapshot),
    [state.resolutions, stressSnapshot]
  );

  const seasonInfo = useMemo(
    () => getResolutionSeasonForDate(state.referenceDate),
    [state.referenceDate]
  );

  const setTheme = useCallback((theme: "dark" | "light") => {
    setState((prev) => ({ ...prev, theme }));
  }, []);

  const toggleTheme = useCallback(() => {
    setState((prev) => ({
      ...prev,
      theme: prev.theme === "dark" ? "light" : "dark",
    }));
  }, []);

  /**
   * Automatically rolls over the calendar, milestones, reference date, and Kanban due dates
   * to any selected academic year with zero code edits.
   */
  const setActiveYear = useCallback((targetYear: number) => {
    setState((prev) => {
      if (targetYear === prev.activeYear) return prev;
      const oldYearStr = String(prev.activeYear);
      const newYearStr = String(targetYear);
      return {
        ...prev,
        activeYear: targetYear,
        referenceDate: shiftDateToYear(prev.referenceDate, targetYear),
        user: {
          ...prev.user,
          semester_label: `Academic Year ${targetYear} · Even & Odd Sem`,
        },
        calendar: {
          ...prev.calendar,
          title: prev.calendar.title.includes(oldYearStr)
            ? prev.calendar.title.replaceAll(oldYearStr, newYearStr)
            : `B.Tech CSE · ${targetYear} Master Calendar`,
        },
        events: prev.events.map((evt) => ({
          ...evt,
          start_date: shiftDateToYear(evt.start_date, targetYear),
          end_date: shiftDateToYear(evt.end_date, targetYear),
          title: evt.title.replaceAll(oldYearStr, newYearStr),
        })),
        kanbanTasks: prev.kanbanTasks.map((t) => ({
          ...t,
          due_date: shiftDateToYear(t.due_date, targetYear),
        })),
      };
    });
  }, []);

  const setReferenceDate = useCallback((referenceDate: string) => {
    const parsedYear = Number(referenceDate.slice(0, 4));
    setState((prev) => ({
      ...prev,
      referenceDate,
      activeYear:
        Number.isInteger(parsedYear) && parsedYear >= 2024 && parsedYear <= 2099
          ? parsedYear
          : prev.activeYear,
    }));
  }, []);

  const updateUserProfile = useCallback((patch: Partial<UserProfile>) => {
    setState((prev) => ({
      ...prev,
      user: { ...prev.user, ...patch },
    }));
  }, []);

  const updateCalendarMeta = useCallback((patch: Partial<AcademicCalendar>) => {
    setState((prev) => ({
      ...prev,
      calendar: { ...prev.calendar, ...patch },
    }));
  }, []);

  const addEvent = useCallback(
    (evt: Omit<AcademicEvent, "id" | "calendar_id">): AcademicEvent => {
      const created: AcademicEvent = {
        ...evt,
        id: generateId("evt"),
        calendar_id: state.calendar.id || DEMO_CALENDAR_ID,
      };
      setState((prev) => ({
        ...prev,
        events: [...prev.events, created].sort((a, b) =>
          a.start_date.localeCompare(b.start_date)
        ),
      }));
      return created;
    },
    [state.calendar.id]
  );

  const updateEvent = useCallback(
    (id: string, patch: Partial<AcademicEvent>) => {
      setState((prev) => ({
        ...prev,
        events: prev.events
          .map((e) => (e.id === id ? { ...e, ...patch } : e))
          .sort((a, b) => a.start_date.localeCompare(b.start_date)),
      }));
    },
    []
  );

  const deleteEvent = useCallback((id: string) => {
    setState((prev) => ({
      ...prev,
      events: prev.events.filter((e) => e.id !== id),
    }));
  }, []);

  const importParsedEvents = useCallback(
    (rows: ParsedCalendarEvent[]): number => {
      if (rows.length === 0) return 0;
      const newEvents: AcademicEvent[] = rows.map((row) => ({
        id: generateId("evt_ai"),
        calendar_id: state.calendar.id || DEMO_CALENDAR_ID,
        title: row.title,
        event_type: row.event_type,
        start_date: row.start_date,
        end_date: row.end_date >= row.start_date ? row.end_date : row.start_date,
        stress_weight: row.stress_weight,
        notes: "Imported via AcaFlow AI PDF Calendar Parser",
      }));

      setState((prev) => ({
        ...prev,
        events: [...prev.events, ...newEvents].sort((a, b) =>
          a.start_date.localeCompare(b.start_date)
        ),
      }));
      return newEvents.length;
    },
    [state.calendar.id]
  );

  const applyTemplatePreset = useCallback((preset: "btech" | "gate") => {
    setState((prev) => {
      const y = prev.activeYear;
      const events =
        preset === "gate"
          ? buildGateEventsForYear(y)
          : buildBtechEventsForYear(y);
      return {
        ...prev,
        calendar: {
          ...prev.calendar,
          title:
            preset === "gate"
              ? `GATE CSE ${y} & Placement Calendar`
              : `B.Tech CSE · ${y} Master Calendar`,
          institution:
            preset === "gate"
              ? "IIT / NIT Competitive Track"
              : "Dr. A.P.J. Abdul Kalam Technical University (AKTU)",
        },
        events,
      };
    });
  }, []);

  const cloneSharedCalendar = useCallback(
    (slug: string): { ok: boolean; count: number; title?: string } => {
      const target = resolvePublicCalendarBySlug(slug, state.activeYear);
      if (!target) {
        return { ok: false, count: 0 };
      }
      const clonedEvents = target.events.map((evt) => ({
        ...evt,
        id: generateId("evt_clone"),
        calendar_id: state.calendar.id || DEMO_CALENDAR_ID,
      }));
      setState((prev) => ({
        ...prev,
        calendar: {
          ...prev.calendar,
          title: `${target.calendar.title} (Cloned)`,
          institution: target.calendar.institution,
        },
        events: clonedEvents,
      }));
      return {
        ok: true,
        count: clonedEvents.length,
        title: target.calendar.title,
      };
    },
    [state.activeYear, state.calendar.id]
  );

  const addResolution = useCallback(
    (
      input: Pick<
        Resolution,
        "title" | "category" | "normal_target_mins" | "maintenance_target_mins"
      >
    ): Resolution => {
      const created: Resolution = {
        id: generateId("res"),
        user_id: state.user.id || DEMO_USER_ID,
        title: input.title,
        category: input.category || "Focus",
        normal_target_mins: Math.max(5, input.normal_target_mins),
        maintenance_target_mins: Math.min(
          Math.max(5, input.maintenance_target_mins),
          Math.max(5, input.normal_target_mins)
        ),
        current_streak: 0,
        longest_streak: 0,
        is_active: true,
        created_at: new Date().toISOString(),
      };
      setState((prev) => ({
        ...prev,
        resolutions: [created, ...prev.resolutions],
      }));
      return created;
    },
    [state.user.id]
  );

  const deleteResolution = useCallback((id: string) => {
    setState((prev) => ({
      ...prev,
      resolutions: prev.resolutions.filter((r) => r.id !== id),
    }));
  }, []);

  const recordCheckin = useCallback(
    (
      resolutionId: string,
      status: Exclude<CheckinStatus, "pending">,
      dateStr?: string
    ): { log: CheckinLog; newStreak: number } => {
      const targetDate = dateStr || state.referenceDate;
      const res = state.resolutions.find((r) => r.id === resolutionId);
      const targetMins =
        stressSnapshot.mode === "maintenance"
          ? (res?.maintenance_target_mins ?? 15)
          : (res?.normal_target_mins ?? 45);

      const existing = state.checkinLogs.find(
        (c) => c.resolution_id === resolutionId && c.log_date === targetDate
      );
      const alreadyDone = existing?.status === "done";
      const currentStreak = res?.current_streak ?? 0;
      const nextStreak =
        status === "done" && !alreadyDone ? currentStreak + 1 : currentStreak;

      const updatedLog: CheckinLog = {
        id: existing?.id ?? generateId("chk"),
        resolution_id: resolutionId,
        user_id: state.user.id,
        log_date: targetDate,
        applied_mode: stressSnapshot.mode,
        target_mins: targetMins,
        status,
        completed_at: status === "done" ? new Date().toISOString() : null,
      };

      setState((prev) => {
        const nextLogs = existing
          ? prev.checkinLogs.map((c) =>
              c.id === existing.id ? updatedLog : c
            )
          : [updatedLog, ...prev.checkinLogs];

        const nextResolutions = prev.resolutions.map((r) => {
          if (r.id !== resolutionId) return r;
          const computedStreak =
            status === "done" && !alreadyDone
              ? r.current_streak + 1
              : r.current_streak;
          return {
            ...r,
            current_streak: computedStreak,
            longest_streak: Math.max(r.longest_streak, computedStreak),
          };
        });

        return {
          ...prev,
          checkinLogs: nextLogs,
          resolutions: nextResolutions,
        };
      });

      return { log: updatedLog, newStreak: nextStreak };
    },
    [
      state.checkinLogs,
      state.referenceDate,
      state.resolutions,
      state.user.id,
      stressSnapshot.mode,
    ]
  );

  const addKanbanTask = useCallback(
    (task: Omit<KanbanTask, "id">): KanbanTask => {
      const created: KanbanTask = { ...task, id: generateId("tsk") };
      setState((prev) => ({
        ...prev,
        kanbanTasks: [created, ...prev.kanbanTasks],
      }));
      return created;
    },
    []
  );

  const moveKanbanTask = useCallback(
    (taskId: string, column: KanbanColumnId) => {
      setState((prev) => ({
        ...prev,
        kanbanTasks: prev.kanbanTasks.map((t) =>
          t.id === taskId ? { ...t, column } : t
        ),
      }));
    },
    []
  );

  const deleteKanbanTask = useCallback((taskId: string) => {
    setState((prev) => ({
      ...prev,
      kanbanTasks: prev.kanbanTasks.filter((t) => t.id !== taskId),
    }));
  }, []);

  const appendNotificationLog = useCallback(
    (log: Omit<NotificationLog, "id">) => {
      const created: NotificationLog = { ...log, id: generateId("ntf") };
      setState((prev) => ({
        ...prev,
        notificationLogs: [created, ...prev.notificationLogs].slice(0, 40),
      }));
    },
    []
  );

  const resetDemoWorkspace = useCallback(() => {
    const fresh = getInitialWorkspaceState();
    setState(fresh);
    try {
      window.localStorage.removeItem(STORAGE_KEY);
    } catch {
      // ignore
    }
  }, []);

  const value = useMemo<AcaFlowContextValue>(
    () => ({
      state,
      hydrated,
      stressSnapshot,
      dailyPlans,
      seasonInfo,
      setTheme,
      toggleTheme,
      setActiveYear,
      setReferenceDate,
      updateUserProfile,
      updateCalendarMeta,
      addEvent,
      updateEvent,
      deleteEvent,
      importParsedEvents,
      applyTemplatePreset,
      cloneSharedCalendar,
      addResolution,
      deleteResolution,
      recordCheckin,
      addKanbanTask,
      moveKanbanTask,
      deleteKanbanTask,
      appendNotificationLog,
      resetDemoWorkspace,
    }),
    [
      state,
      hydrated,
      stressSnapshot,
      dailyPlans,
      seasonInfo,
      setTheme,
      toggleTheme,
      setActiveYear,
      setReferenceDate,
      updateUserProfile,
      updateCalendarMeta,
      addEvent,
      updateEvent,
      deleteEvent,
      importParsedEvents,
      applyTemplatePreset,
      cloneSharedCalendar,
      addResolution,
      deleteResolution,
      recordCheckin,
      addKanbanTask,
      moveKanbanTask,
      deleteKanbanTask,
      appendNotificationLog,
      resetDemoWorkspace,
    ]
  );

  return React.createElement(AcaFlowContext.Provider, { value }, children);
}

export function useAcaFlow(): AcaFlowContextValue {
  const ctx = useContext(AcaFlowContext);
  if (!ctx) {
    throw new Error("useAcaFlow must be used inside <AcaFlowProvider>");
  }
  return ctx;
}
