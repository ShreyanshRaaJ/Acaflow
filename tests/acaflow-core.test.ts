import { describe, expect, it } from "vitest";
import {
  buildDailyResolutionPlans,
  buildNotificationSlotKey,
  evaluateExamStress,
  isWithinIstWindow,
  renderReminderMessage,
} from "@/lib/exam-engine";
import { foldIcsLine, generateIcsCalendar } from "@/lib/ics-generator";
import { recordNotificationIdempotent } from "@/lib/server-store";
import {
  buildBtechEventsForYear,
  buildSeedResolutions,
  resolvePublicCalendarBySlug,
} from "@/lib/seed-data";
import {
  getActiveAcademicYear,
  getResolutionSeasonForDate,
  shiftDateToYear,
} from "@/lib/academic-year";
import {
  generateStatelessTelegramToken,
  verifyStatelessTelegramToken,
} from "@/lib/telegram-token";
import type { AcademicEvent, NotificationLog } from "@/types/acaflow";

const EVENTS_SAMPLE = buildBtechEventsForYear(2028);
const RESOLUTIONS_SAMPLE = buildSeedResolutions(2028);

describe("Evergreen Academic Year & Jan–Mar Resolution Cycle (lib/academic-year.ts)", () => {
  it("activates New {Year} Resolutions automatically during Jan–Mar of any year", () => {
    const q1_2027 = getResolutionSeasonForDate("2027-01-15");
    expect(q1_2027.isNewYearResolutionWindow).toBe(true);
    expect(q1_2027.phase).toBe("new_year_launch");
    expect(q1_2027.panelHeading).toBe("New 2027 Resolutions");

    const q1_2028 = getResolutionSeasonForDate("2028-03-10");
    expect(q1_2028.isNewYearResolutionWindow).toBe(true);
    expect(q1_2028.panelHeading).toBe("New 2028 Resolutions");

    const q1_2030 = getResolutionSeasonForDate("2030-02-01");
    expect(q1_2030.isNewYearResolutionWindow).toBe(true);
    expect(q1_2030.panelHeading).toBe("New 2030 Resolutions");
  });

  it("transitions to semester continuity (Apr–Sep) and year-end rollover (Oct–Dec)", () => {
    const midYear = getResolutionSeasonForDate("2028-06-15");
    expect(midYear.isNewYearResolutionWindow).toBe(false);
    expect(midYear.phase).toBe("semester_core");
    expect(midYear.panelHeading).toBe("2028 Active Resolutions");

    const lateYear = getResolutionSeasonForDate("2028-11-18");
    expect(lateYear.isNewYearResolutionWindow).toBe(false);
    expect(lateYear.phase).toBe("year_end_rollover");
    expect(lateYear.bannerTitle).toContain("2029");
  });

  it("rolls active academic year ahead in late December and clamps leap days safely", () => {
    expect(getActiveAcademicYear(new Date("2027-05-10T06:00:00.000Z"))).toBe(
      2027
    );
    expect(getActiveAcademicYear(new Date("2027-12-23T06:00:00.000Z"))).toBe(
      2028
    );
    expect(shiftDateToYear("2028-02-29", 2029)).toBe("2029-02-28");
  });

  it("resolves evergreen and year-specific public share slugs dynamically", () => {
    const evergreen = resolvePublicCalendarBySlug("btech-sem2", 2029);
    expect(evergreen?.calendar.title).toContain("2029");
    expect(evergreen?.events[0]?.start_date.startsWith("2029-")).toBe(true);

    const specific = resolvePublicCalendarBySlug("btech-sem2-2031", 2027);
    expect(specific?.calendar.title).toContain("2031");
  });
});

describe("Exam-Aware Engine (lib/exam-engine.ts)", () => {
  it("stays in normal mode when no high-stress events fall inside the 5-day window", () => {
    const snapshot = evaluateExamStress(EVENTS_SAMPLE, "2028-02-04");
    expect(snapshot.mode).toBe("normal");
    expect(snapshot.maxStress).toBe(0);
    expect(snapshot.totalStress).toBe(0);

    const plans = buildDailyResolutionPlans(RESOLUTIONS_SAMPLE, snapshot);
    expect(plans[0]?.targetMins).toBe(60);
    expect(plans[0]?.appliedMode).toBe("normal");
    expect(plans[0]?.savedMins).toBe(0);
  });

  it("engages maintenance mode when maxStress >= 4 within 5 days (Mid-Sem)", () => {
    const snapshot = evaluateExamStress(EVENTS_SAMPLE, "2028-03-25");
    expect(snapshot.mode).toBe("maintenance");
    expect(snapshot.maxStress).toBe(4);
    expect(snapshot.reason).toContain("Exam Focus Mode");

    const plans = buildDailyResolutionPlans(RESOLUTIONS_SAMPLE, snapshot);
    expect(plans[0]?.targetMins).toBe(15);
    expect(plans[0]?.appliedMode).toBe("maintenance");
    expect(plans[0]?.savedMins).toBe(45);
  });

  it("engages maintenance mode when totalStress >= 6 even if every single event has weight < 4", () => {
    const stackedEvents: AcademicEvent[] = [
      {
        id: "e1",
        calendar_id: "c1",
        title: "OS Lab Viva",
        event_type: "viva",
        start_date: "2028-06-02",
        end_date: "2028-06-02",
        stress_weight: 3,
      },
      {
        id: "e2",
        calendar_id: "c1",
        title: "DBMS Practical",
        event_type: "practical",
        start_date: "2028-06-04",
        end_date: "2028-06-04",
        stress_weight: 3,
      },
    ];

    const snapshot = evaluateExamStress(stackedEvents, "2028-06-01");
    expect(snapshot.maxStress).toBe(3);
    expect(snapshot.totalStress).toBe(6);
    expect(snapshot.mode).toBe("maintenance");
  });

  it("formats reminders with tone presets and interpolates template variables", () => {
    const snapshot = evaluateExamStress(EVENTS_SAMPLE, "2028-03-25");
    const plans = buildDailyResolutionPlans(RESOLUTIONS_SAMPLE, snapshot);

    const strictText = renderReminderMessage({
      userName: "Aarav Sharma",
      plans,
      snapshot,
      tone: "strict_mentor",
      slotType: "morning",
    });
    expect(strictText).toContain("Aarav");
    expect(strictText).toContain("Exam Focus Mode");

    const customText = renderReminderMessage({
      userName: "Aarav Sharma",
      plans,
      snapshot,
      tone: "chill_dost",
      slotType: "checkin",
      customTemplate:
        "Hi {{name}}! Focus: {{resolution}} | Exam in {{exam_days_left}} ({{mode}})",
    });
    expect(customText).toContain("Hi Aarav!");
    expect(customText).toContain("15 min");
    expect(customText).toContain("4d");
    expect(customText).toContain("Exam Focus Mode");
  });
});

describe("IST 15-Minute Window Matching", () => {
  it("matches exact and ±15 minute timestamps in Asia/Kolkata (UTC+05:30)", () => {
    const exact = new Date("2028-03-25T02:00:00.000Z");
    const plus14 = new Date("2028-03-25T02:14:00.000Z");
    const minus15 = new Date("2028-03-25T01:45:00.000Z");
    const plus16 = new Date("2028-03-25T02:16:00.000Z");

    expect(isWithinIstWindow("07:30", exact, 15)).toBe(true);
    expect(isWithinIstWindow("07:30", plus14, 15)).toBe(true);
    expect(isWithinIstWindow("07:30", minus15, 15)).toBe(true);
    expect(isWithinIstWindow("07:30", plus16, 15)).toBe(false);
  });

  it("handles IST midnight wraparound cleanly", () => {
    const lateNightIst = new Date("2028-03-25T18:25:00.000Z");
    expect(isWithinIstWindow("00:05", lateNightIst, 15)).toBe(true);
    expect(isWithinIstWindow("00:20", lateNightIst, 15)).toBe(false);
  });
});

describe("Notification Idempotency (UNIQUE user_id, slot_key)", () => {
  it("prevents duplicate sends for the same user and slot_key", () => {
    const slotIndex = new Set<string>();
    const logs: NotificationLog[] = [];
    const slotKey = buildNotificationSlotKey("2028-03-25", "morning");

    const firstLog: NotificationLog = {
      id: "n1",
      user_id: "usr_1",
      channel: "telegram",
      slot_key: slotKey,
      external_message_id: "tg_101",
      status: "sent",
      sent_at: "2028-03-25T02:00:00.000Z",
    };

    const first = recordNotificationIdempotent(firstLog, slotIndex, logs);
    expect(first.inserted).toBe(true);
    expect(first.log.status).toBe("sent");
    expect(logs).toHaveLength(1);

    const duplicate = recordNotificationIdempotent(
      { ...firstLog, id: "n2" },
      slotIndex,
      logs
    );
    expect(duplicate.inserted).toBe(false);
    expect(duplicate.log.status).toBe("skipped_duplicate");
    expect(logs).toHaveLength(1);

    const eveningSlot = buildNotificationSlotKey("2028-03-25", "checkin");
    const evening = recordNotificationIdempotent(
      { ...firstLog, id: "n3", slot_key: eveningSlot },
      slotIndex,
      logs
    );
    expect(evening.inserted).toBe(true);
    expect(logs).toHaveLength(2);
  });
});

describe("RFC 5545 .ics Calendar Formatting", () => {
  it("generates valid VCALENDAR with CRLF, IST timezone, and exclusive DTEND", () => {
    const events: AcademicEvent[] = [
      {
        id: "evt_midsem_test",
        calendar_id: "cal_1",
        title: "Mid-Sem, OS; DBMS Exam",
        event_type: "midsem",
        start_date: "2028-03-29",
        end_date: "2028-04-03",
        stress_weight: 4,
        notes: "Bring admit card\nUnits 1-3",
      },
    ];

    const ics = generateIcsCalendar(
      events,
      "B.Tech Master Calendar",
      new Date("2028-01-01T00:00:00.000Z")
    );

    expect(ics.startsWith("BEGIN:VCALENDAR\r\n")).toBe(true);
    expect(ics.endsWith("END:VCALENDAR\r\n")).toBe(true);
    expect(ics).toContain("VERSION:2.0\r\n");
    expect(ics).toContain("X-WR-TIMEZONE:Asia/Kolkata\r\n");
    expect(ics).toContain("DTSTART;VALUE=DATE:20280329\r\n");
    expect(ics).toContain("DTEND;VALUE=DATE:20280404\r\n");
    expect(ics).toContain("SUMMARY:Mid-Sem\\, OS\\; DBMS Exam\r\n");
    expect(ics).toContain("UID:evt_midsem_test@acaflow.in\r\n");
  });

  it("folds lines exceeding 75 characters with CRLF + single space", () => {
    const longLine = "SUMMARY:" + "A".repeat(120);
    const folded = foldIcsLine(longLine);
    const lines = folded.split("\r\n");
    expect(lines.length).toBeGreaterThan(1);
    expect(lines[0]!.length).toBeLessThanOrEqual(75);
    expect(lines[1]!.startsWith(" ")).toBe(true);
    expect(lines[1]!.length).toBeLessThanOrEqual(75);
  });
});

describe("Stateless HMAC Telegram Deep-Link Tokens (lib/telegram-token.ts)", () => {
  it("encodes & verifies Supabase UUIDs within Telegram 64-char safe alphabet", () => {
    const uuid = "550e8400-e29b-41d4-a716-446655440000";
    const { token } = generateStatelessTelegramToken(uuid, 600);
    expect(token.length).toBeLessThanOrEqual(64);
    expect(/^[A-Za-z0-9_-]+$/.test(token)).toBe(true);

    const verified = verifyStatelessTelegramToken(token);
    expect(verified.ok).toBe(true);
    expect(verified.userId).toBe(uuid);
  });

  it("rejects tampered and expired tokens cleanly", () => {
    const { token } = generateStatelessTelegramToken("usr_demo", 600);
    const tampered = token.slice(0, -1) + (token.endsWith("a") ? "b" : "a");
    expect(verifyStatelessTelegramToken(tampered).ok).toBe(false);

    const expired = generateStatelessTelegramToken("usr_demo", -10);
    expect(verifyStatelessTelegramToken(expired.token).ok).toBe(false);
  });
});
