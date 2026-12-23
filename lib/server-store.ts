import crypto from "crypto";
import type {
  AcademicCalendar,
  AcademicEvent,
  CheckinLog,
  CheckinStatus,
  NotificationLog,
  Resolution,
  UserProfile,
} from "@/types/acaflow";
import {
  DEFAULT_CALENDAR,
  DEFAULT_USER_PROFILE,
  resolvePublicCalendarBySlug,
  SEED_BTECH_EVENTS,
  SEED_CHECKIN_LOGS,
  SEED_NOTIFICATION_LOGS,
  SEED_RESOLUTIONS,
} from "@/lib/seed-data";
import { getActiveAcademicYear } from "@/lib/academic-year";

export interface TelegramLinkTokenRecord {
  token: string;
  userId: string;
  expiresAt: number;
  used: boolean;
}

export interface ServerMemoryState {
  users: Map<string, UserProfile>;
  calendars: Map<string, AcademicCalendar>;
  events: AcademicEvent[];
  resolutions: Resolution[];
  checkinLogs: CheckinLog[];
  notificationLogs: NotificationLog[];
  notificationSlotIndex: Set<string>; // `${userId}::${slotKey}` enforcing UNIQUE(user_id, slot_key)
  telegramTokens: Map<string, TelegramLinkTokenRecord>;
  cloneCounts: Map<string, number>;
}

const globalForServerStore = globalThis as unknown as {
  __acaflowServerState?: ServerMemoryState;
};

function createInitialServerState(): ServerMemoryState {
  const users = new Map<string, UserProfile>();
  users.set(DEFAULT_USER_PROFILE.id, { ...DEFAULT_USER_PROFILE });

  const calendars = new Map<string, AcademicCalendar>();
  calendars.set(DEFAULT_CALENDAR.id, { ...DEFAULT_CALENDAR });

  const notificationLogs = SEED_NOTIFICATION_LOGS.map((n) => ({ ...n }));
  const notificationSlotIndex = new Set<string>(
    notificationLogs.map((n) => `${n.user_id}::${n.slot_key}`)
  );

  return {
    users,
    calendars,
    events: SEED_BTECH_EVENTS.map((e) => ({ ...e })),
    resolutions: SEED_RESOLUTIONS.map((r) => ({ ...r })),
    checkinLogs: SEED_CHECKIN_LOGS.map((c) => ({ ...c })),
    notificationLogs,
    notificationSlotIndex,
    telegramTokens: new Map(),
    cloneCounts: new Map(),
  };
}

export function getServerStore(): ServerMemoryState {
  if (!globalForServerStore.__acaflowServerState) {
    globalForServerStore.__acaflowServerState = createInitialServerState();
  }
  return globalForServerStore.__acaflowServerState;
}

export function getPublicCalendarFromStore(slug: string) {
  const store = getServerStore();
  const resolved = resolvePublicCalendarBySlug(slug, getActiveAcademicYear());
  if (!resolved) return null;
  const currentCount = store.cloneCounts.get(slug) ?? resolved.cloneCount;
  return {
    ...resolved,
    cloneCount: currentCount,
  };
}

export function incrementPublicCalendarCloneCount(slug: string): number {
  const store = getServerStore();
  const resolved = resolvePublicCalendarBySlug(slug, getActiveAcademicYear());
  const next = (store.cloneCounts.get(slug) ?? resolved?.cloneCount ?? 418) + 1;
  store.cloneCounts.set(slug, next);
  return next;
}

export function createTelegramLinkToken(
  userId: string = DEFAULT_USER_PROFILE.id,
  ttlMs = 10 * 60 * 1000
): TelegramLinkTokenRecord {
  const store = getServerStore();
  const token = crypto.randomBytes(18).toString("base64url");
  const record: TelegramLinkTokenRecord = {
    token,
    userId,
    expiresAt: Date.now() + ttlMs,
    used: false,
  };
  store.telegramTokens.set(token, record);
  return record;
}

export function consumeTelegramLinkToken(
  token: string,
  chatId: string,
  username?: string
): { ok: boolean; reason?: string; user?: UserProfile } {
  const store = getServerStore();
  const record = store.telegramTokens.get(token);
  if (!record) {
    return { ok: false, reason: "Invalid or unknown pairing token." };
  }
  if (record.used) {
    return { ok: false, reason: "Pairing token has already been used." };
  }
  if (Date.now() > record.expiresAt) {
    store.telegramTokens.delete(token);
    return { ok: false, reason: "Pairing token expired (10-minute limit)." };
  }

  record.used = true;
  const user = store.users.get(record.userId);
  if (!user) {
    return { ok: false, reason: "User account not found." };
  }

  user.telegram_chat_id = chatId;
  if (username) {
    user.telegram_username = username;
  }
  store.users.set(user.id, user);
  return { ok: true, user };
}

export function recordNotificationIdempotent(
  log: NotificationLog,
  slotIndex: Set<string>,
  logsCollection: NotificationLog[]
): { inserted: boolean; log: NotificationLog } {
  const compositeKey = `${log.user_id}::${log.slot_key}`;
  if (slotIndex.has(compositeKey)) {
    return {
      inserted: false,
      log: { ...log, status: "skipped_duplicate" },
    };
  }
  slotIndex.add(compositeKey);
  logsCollection.unshift(log);
  return { inserted: true, log };
}

export function updateCheckinAndStreakInServerStore(
  logId: string,
  action: "done" | "shift" | "skip"
): { ok: boolean; log?: CheckinLog; resolution?: Resolution } {
  const store = getServerStore();
  let log = store.checkinLogs.find((c) => c.id === logId);

  if (!log) {
    const primaryRes = store.resolutions[0];
    if (!primaryRes) return { ok: false };
    const year = getActiveAcademicYear();
    log = {
      id: logId,
      resolution_id: primaryRes.id,
      user_id: primaryRes.user_id,
      log_date: `${year}-03-25`,
      applied_mode: "maintenance",
      target_mins: primaryRes.maintenance_target_mins,
      status: "pending",
      completed_at: null,
    };
    store.checkinLogs.unshift(log);
  }

  const statusMap: Record<"done" | "shift" | "skip", CheckinStatus> = {
    done: "done",
    shift: "shifted",
    skip: "skipped",
  };

  const previousStatus = log.status;
  log.status = statusMap[action];
  log.completed_at = action === "done" ? new Date().toISOString() : null;

  const resolution = store.resolutions.find((r) => r.id === log.resolution_id);
  if (resolution && action === "done" && previousStatus !== "done") {
    resolution.current_streak += 1;
    if (resolution.current_streak > resolution.longest_streak) {
      resolution.longest_streak = resolution.current_streak;
    }
  }

  return { ok: true, log, resolution };
}
