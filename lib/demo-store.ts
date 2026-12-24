"use client";

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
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
import { getSupabaseBrowserClient, isSupabaseConfigured } from "@/lib/supabase";
import { formatCalendarTitleForTrack } from "@/lib/tracks";
import { generateId } from "@/lib/utils";

const STORAGE_KEY = "acaflow_evergreen_workspace_v3";

const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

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
    referenceDate: `${year}-03-25`,
    theme: "dark",
  };
}

interface AcaFlowContextValue {
  state: AcaFlowWorkspaceState;
  hydrated: boolean;
  isAuthenticated: boolean;
  supabaseSyncing: boolean;
  stressSnapshot: ExamStressSnapshot;
  dailyPlans: DailyResolutionPlan[];
  seasonInfo: ResolutionSeasonInfo;
  setTheme: (theme: "dark" | "light") => void;
  toggleTheme: () => void;
  setActiveYear: (year: number) => void;
  setReferenceDate: (dateStr: string) => void;
  updateUserProfile: (patch: Partial<UserProfile>) => void;
  selectAcademicTrack: (trackLabel: string, customInstitution?: string) => void;
  updateCalendarMeta: (patch: Partial<AcademicCalendar>) => void;
  addEvent: (evt: Omit<AcademicEvent, "id" | "calendar_id">) => AcademicEvent;
  updateEvent: (id: string, patch: Partial<AcademicEvent>) => void;
  deleteEvent: (id: string) => void;
  clearAllEvents: () => void;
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
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [supabaseSyncing, setSupabaseSyncing] = useState(false);
  const authUserIdRef = useRef<string | null>(null);
  const supabaseCalendarIdRef = useRef<string | null>(null);

  // 1. Hydrate localStorage for unauthenticated / local demo mode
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

  // 2. When authenticated via Supabase, load REAL user calendars & events (ZERO fake demo data!)
  useEffect(() => {
    if (!isSupabaseConfigured()) return;
    const supabase = getSupabaseBrowserClient();
    if (!supabase) return;

    let cancelled = false;

    const loadAuthenticatedWorkspace = async (authUser: {
      id: string;
      email?: string;
      user_metadata?: Record<string, unknown>;
    }) => {
      authUserIdRef.current = authUser.id;
      setIsAuthenticated(true);
      setSupabaseSyncing(true);

      try {
        const metaTrack =
          (authUser.user_metadata?.academic_track as string | undefined) || "";
        const metaName =
          (authUser.user_metadata?.full_name as string | undefined) ||
          (authUser.user_metadata?.name as string | undefined) ||
          authUser.email?.split("@")[0] ||
          "Student";

        const [calRes, resRes, notifRes] = await Promise.all([
          supabase
            .from("academic_calendars")
            .select("*")
            .eq("owner_id", authUser.id)
            .order("created_at", { ascending: false })
            .limit(1),
          supabase
            .from("resolutions")
            .select("*")
            .eq("user_id", authUser.id)
            .order("created_at", { ascending: false }),
          supabase
            .from("notification_logs")
            .select("*")
            .eq("user_id", authUser.id)
            .order("sent_at", { ascending: false })
            .limit(25),
        ]);

        const existingCal = (calRes.data?.[0] as AcademicCalendar | undefined) ?? null;
        let realEvents: AcademicEvent[] = [];

        if (existingCal) {
          supabaseCalendarIdRef.current = existingCal.id;
          const { data: evts } = await supabase
            .from("academic_events")
            .select("*")
            .eq("calendar_id", existingCal.id)
            .order("start_date", { ascending: true });
          realEvents = (evts ?? []) as AcademicEvent[];
        } else {
          supabaseCalendarIdRef.current = null;
        }

        if (cancelled) return;

        setState((prev) => {
          const year = prev.activeYear;
          const resolvedTrack =
            existingCal?.institution ||
            metaTrack ||
            "Select your branch or exam";
          const resolvedCal: AcademicCalendar = existingCal ?? {
            id: `cal_${authUser.id.slice(0, 8)}`,
            owner_id: authUser.id,
            title: formatCalendarTitleForTrack(resolvedTrack, year),
            institution: resolvedTrack,
            share_slug: `u-${authUser.id.slice(0, 8)}`,
            is_public: false,
            created_at: new Date().toISOString(),
          };

          const realResolutions = (resRes.data ?? []) as Resolution[];
          const realNotifs = (notifRes.data ?? []) as NotificationLog[];

          return {
            ...prev,
            user: {
              ...prev.user,
              id: authUser.id,
              email: authUser.email || prev.user.email,
              full_name: metaName,
              institution: resolvedTrack,
            },
            calendar: resolvedCal,
            // CRITICAL: Never inject fake demo events for authenticated production users
            events: realEvents,
            resolutions:
              realResolutions.length > 0 ? realResolutions : prev.resolutions,
            notificationLogs: realNotifs,
          };
        });
      } finally {
        if (!cancelled) setSupabaseSyncing(false);
      }
    };

    supabase.auth
      .getUser()
      .then(({ data }) => {
        if (data.user && !cancelled) {
          void loadAuthenticatedWorkspace(data.user);
        }
      })
      .catch(() => {
        // Offline / transient
      });

    const { data: listener } = supabase.auth.onAuthStateChange(
      (_event, session) => {
        if (session?.user) {
          void loadAuthenticatedWorkspace(session.user);
        } else {
          authUserIdRef.current = null;
          supabaseCalendarIdRef.current = null;
          setIsAuthenticated(false);
        }
      }
    );

    return () => {
      cancelled = true;
      listener.subscription.unsubscribe();
    };
  }, []);

  // Persist to localStorage & sync document dark class
  useEffect(() => {
    if (!hydrated) return;
    if (!isAuthenticated) {
      try {
        window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
      } catch {
        // Quota or private browsing
      }
    }
    const root = document.documentElement;
    if (state.theme === "dark") {
      root.classList.add("dark");
    } else {
      root.classList.remove("dark");
    }
  }, [state, hydrated, isAuthenticated]);

  // Helper: ensure authenticated user has a personal `academic_calendars` row in Supabase
  const ensureSupabaseCalendarId = useCallback(
    async (
      fallbackTitle: string,
      fallbackInstitution: string
    ): Promise<string | null> => {
      const userId = authUserIdRef.current;
      if (!userId) return null;
      if (supabaseCalendarIdRef.current) return supabaseCalendarIdRef.current;

      const supabase = getSupabaseBrowserClient();
      if (!supabase) return null;

      const slug = `cal-${userId.slice(0, 8)}-${Date.now().toString(36)}`;
      const { data, error } = await supabase
        .from("academic_calendars")
        .insert({
          owner_id: userId,
          title: fallbackTitle,
          institution: fallbackInstitution,
          share_slug: slug,
          is_public: false,
        })
        .select("*")
        .single();

      if (error || !data) {
        console.error("[workspace] Failed to create calendar in Supabase:", error);
        return null;
      }

      supabaseCalendarIdRef.current = data.id;
      setState((prev) => ({ ...prev, calendar: data as AcademicCalendar }));
      return data.id as string;
    },
    []
  );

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
          semester_label: `Academic Year ${targetYear}`,
        },
        calendar: {
          ...prev.calendar,
          title: prev.calendar.title.includes(oldYearStr)
            ? prev.calendar.title.replaceAll(oldYearStr, newYearStr)
            : formatCalendarTitleForTrack(prev.user.institution, targetYear),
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

  const selectAcademicTrack = useCallback(
    (trackLabel: string, customInstitution?: string) => {
      const displayTrack = customInstitution?.trim()
        ? `${trackLabel} · ${customInstitution.trim()}`
        : trackLabel.trim();

      setState((prev) => {
        const nextTitle = formatCalendarTitleForTrack(
          trackLabel,
          prev.activeYear
        );
        return {
          ...prev,
          user: {
            ...prev.user,
            institution: displayTrack,
          },
          calendar: {
            ...prev.calendar,
            title: nextTitle,
            institution: displayTrack,
          },
        };
      });

      // Persist selected track/branch to Supabase user metadata & calendar row when signed in
      const supabase = getSupabaseBrowserClient();
      if (supabase && authUserIdRef.current) {
        void supabase.auth.updateUser({
          data: { academic_track: displayTrack },
        });
        const nextTitle = formatCalendarTitleForTrack(
          trackLabel,
          state.activeYear
        );
        if (supabaseCalendarIdRef.current) {
          void supabase
            .from("academic_calendars")
            .update({ title: nextTitle, institution: displayTrack })
            .eq("id", supabaseCalendarIdRef.current);
        } else {
          void ensureSupabaseCalendarId(nextTitle, displayTrack);
        }
      }
    },
    [ensureSupabaseCalendarId, state.activeYear]
  );

  const updateCalendarMeta = useCallback((patch: Partial<AcademicCalendar>) => {
    setState((prev) => ({
      ...prev,
      calendar: { ...prev.calendar, ...patch },
    }));

    const supabase = getSupabaseBrowserClient();
    if (supabase && supabaseCalendarIdRef.current) {
      void supabase
        .from("academic_calendars")
        .update(patch)
        .eq("id", supabaseCalendarIdRef.current);
    }
  }, []);

  const addEvent = useCallback(
    (evt: Omit<AcademicEvent, "id" | "calendar_id">): AcademicEvent => {
      const tempId = generateId("evt");
      const created: AcademicEvent = {
        ...evt,
        id: tempId,
        calendar_id: state.calendar.id || DEMO_CALENDAR_ID,
      };
      setState((prev) => ({
        ...prev,
        events: [...prev.events, created].sort((a, b) =>
          a.start_date.localeCompare(b.start_date)
        ),
      }));

      // Persist directly to Supabase when signed in
      const supabase = getSupabaseBrowserClient();
      if (supabase && authUserIdRef.current) {
        void (async () => {
          const calId = await ensureSupabaseCalendarId(
            state.calendar.title,
            state.calendar.institution
          );
          if (!calId) return;
          const { data, error } = await supabase
            .from("academic_events")
            .insert({
              calendar_id: calId,
              title: evt.title,
              event_type: evt.event_type,
              start_date: evt.start_date,
              end_date: evt.end_date,
              stress_weight: evt.stress_weight,
            })
            .select("*")
            .single();
          if (!error && data) {
            setState((prev) => ({
              ...prev,
              events: prev.events.map((e) =>
                e.id === tempId ? ({ ...e, ...(data as AcademicEvent) }) : e
              ),
            }));
          }
        })();
      }

      return created;
    },
    [ensureSupabaseCalendarId, state.calendar.id, state.calendar.institution, state.calendar.title]
  );

  const updateEvent = useCallback(
    (id: string, patch: Partial<AcademicEvent>) => {
      setState((prev) => ({
        ...prev,
        events: prev.events
          .map((e) => (e.id === id ? { ...e, ...patch } : e))
          .sort((a, b) => a.start_date.localeCompare(b.start_date)),
      }));

      const supabase = getSupabaseBrowserClient();
      if (supabase && authUserIdRef.current && UUID_REGEX.test(id)) {
        const dbPatch: Record<string, unknown> = {};
        if (patch.title !== undefined) dbPatch.title = patch.title;
        if (patch.event_type !== undefined) dbPatch.event_type = patch.event_type;
        if (patch.start_date !== undefined) dbPatch.start_date = patch.start_date;
        if (patch.end_date !== undefined) dbPatch.end_date = patch.end_date;
        if (patch.stress_weight !== undefined)
          dbPatch.stress_weight = patch.stress_weight;
        if (Object.keys(dbPatch).length > 0) {
          void supabase.from("academic_events").update(dbPatch).eq("id", id);
        }
      }
    },
    []
  );

  const deleteEvent = useCallback((id: string) => {
    setState((prev) => ({
      ...prev,
      events: prev.events.filter((e) => e.id !== id),
    }));

    const supabase = getSupabaseBrowserClient();
    if (supabase && authUserIdRef.current && UUID_REGEX.test(id)) {
      void supabase.from("academic_events").delete().eq("id", id);
    }
  }, []);

  const clearAllEvents = useCallback(() => {
    setState((prev) => ({ ...prev, events: [] }));
    const supabase = getSupabaseBrowserClient();
    if (supabase && supabaseCalendarIdRef.current) {
      void supabase
        .from("academic_events")
        .delete()
        .eq("calendar_id", supabaseCalendarIdRef.current);
    }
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
        notes: "Imported via AI Syllabus / Date Sheet Parser",
      }));

      setState((prev) => ({
        ...prev,
        events: [...prev.events, ...newEvents].sort((a, b) =>
          a.start_date.localeCompare(b.start_date)
        ),
      }));

      const supabase = getSupabaseBrowserClient();
      if (supabase && authUserIdRef.current) {
        void (async () => {
          const calId = await ensureSupabaseCalendarId(
            state.calendar.title,
            state.calendar.institution
          );
          if (!calId) return;
          const dbRows = newEvents.map((e) => ({
            calendar_id: calId,
            title: e.title,
            event_type: e.event_type,
            start_date: e.start_date,
            end_date: e.end_date,
            stress_weight: e.stress_weight,
          }));
          const { data } = await supabase
            .from("academic_events")
            .insert(dbRows)
            .select("*");
          if (data) {
            const tempIds = new Set(newEvents.map((e) => e.id));
            setState((prev) => ({
              ...prev,
              events: [
                ...prev.events.filter((e) => !tempIds.has(e.id)),
                ...(data as AcademicEvent[]),
              ].sort((a, b) => a.start_date.localeCompare(b.start_date)),
            }));
          }
        })();
      }

      return newEvents.length;
    },
    [
      ensureSupabaseCalendarId,
      state.calendar.id,
      state.calendar.institution,
      state.calendar.title,
    ]
  );

  const applyTemplatePreset = useCallback((preset: "btech" | "gate") => {
    setState((prev) => {
      const y = prev.activeYear;
      const events =
        preset === "gate"
          ? buildGateEventsForYear(y)
          : buildBtechEventsForYear(y);
      const trackLabel = preset === "gate" ? "GATE" : "B.Tech CSE";
      return {
        ...prev,
        user: {
          ...prev.user,
          institution: trackLabel,
        },
        calendar: {
          ...prev.calendar,
          title: formatCalendarTitleForTrack(trackLabel, y),
          institution: trackLabel,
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
      isAuthenticated,
      supabaseSyncing,
      stressSnapshot,
      dailyPlans,
      seasonInfo,
      setTheme,
      toggleTheme,
      setActiveYear,
      setReferenceDate,
      updateUserProfile,
      selectAcademicTrack,
      updateCalendarMeta,
      addEvent,
      updateEvent,
      deleteEvent,
      clearAllEvents,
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
      isAuthenticated,
      supabaseSyncing,
      stressSnapshot,
      dailyPlans,
      seasonInfo,
      setTheme,
      toggleTheme,
      setActiveYear,
      setReferenceDate,
      updateUserProfile,
      selectAcademicTrack,
      updateCalendarMeta,
      addEvent,
      updateEvent,
      deleteEvent,
      clearAllEvents,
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
