import type {
  AcademicCalendar,
  AcademicEvent,
  CheckinLog,
  KanbanTask,
  NotificationLog,
  Resolution,
  UserProfile,
} from "@/types/acaflow";
import { getActiveAcademicYear } from "@/lib/academic-year";

export const DEMO_USER_ID = "usr_aarav_student";
export const DEMO_CALENDAR_ID = "cal_btech_master";
export const DEMO_PUBLIC_SLUG = "btech-sem2";

export function buildDefaultUserProfile(
  year: number = getActiveAcademicYear()
): UserProfile {
  return {
    id: DEMO_USER_ID,
    email: "student@acaflow.in",
    full_name: "Student",
    institution: "Select your branch or exam",
    semester_label: `Academic Year ${year}`,
    timezone: "Asia/Kolkata",
    telegram_chat_id: null,
    telegram_username: null,
    whatsapp_phone: "+91 98765 43210",
    reminder_channel: "telegram",
    whatsapp_enabled: false,
    email_digest_enabled: true,
    morning_time: "07:30",
    checkin_time: "21:30",
    tone_preset: "chill_dost",
    custom_template: "",
    created_at: `${year - 1}-12-20T06:00:00.000Z`,
  };
}

export function buildDefaultCalendar(
  year: number = getActiveAcademicYear()
): AcademicCalendar {
  return {
    id: DEMO_CALENDAR_ID,
    owner_id: DEMO_USER_ID,
    title: `${year} Academic Calendar`,
    institution: "Select your branch or exam",
    share_slug: DEMO_PUBLIC_SLUG,
    is_public: true,
    created_at: `${year - 1}-12-20T06:00:00.000Z`,
  };
}

export function buildBtechEventsForYear(year: number): AcademicEvent[] {
  const y = String(year);
  return [
    {
      id: `evt_${y}_01_reopen`,
      calendar_id: DEMO_CALENDAR_ID,
      title: "Even Semester Commencement & Course Registration",
      event_type: "assignment",
      start_date: `${y}-01-11`,
      end_date: `${y}-01-13`,
      stress_weight: 2,
      notes: "Finalize electives & lab batches in ERP portal.",
    },
    {
      id: `evt_${y}_01_republic`,
      calendar_id: DEMO_CALENDAR_ID,
      title: "Republic Day Holiday",
      event_type: "holiday",
      start_date: `${y}-01-26`,
      end_date: `${y}-01-26`,
      stress_weight: 0,
      notes: "National gazetted holiday.",
    },
    {
      id: `evt_${y}_02_ct1`,
      calendar_id: DEMO_CALENDAR_ID,
      title: "Class Test 1 (OS, DBMS & Design of Algorithms)",
      event_type: "midsem",
      start_date: `${y}-02-17`,
      end_date: `${y}-02-20`,
      stress_weight: 4,
      notes: "Unit 1 & Unit 2 syllabus across core CSE papers.",
    },
    {
      id: `evt_${y}_03_dsa_sub`,
      calendar_id: DEMO_CALENDAR_ID,
      title: "DBMS Mini-Project ER Schema & Normalization Submission",
      event_type: "assignment",
      start_date: `${y}-03-04`,
      end_date: `${y}-03-06`,
      stress_weight: 2,
      notes: "Submit report PDF + GitHub repo link to lab faculty.",
    },
    {
      id: `evt_${y}_03_holi`,
      calendar_id: DEMO_CALENDAR_ID,
      title: "Holi Festival Break",
      event_type: "holiday",
      start_date: `${y}-03-21`,
      end_date: `${y}-03-23`,
      stress_weight: 0,
      notes: "Campus closed. Ideal for Sunday Reset & light revision.",
    },
    {
      id: `evt_${y}_03_midsem`,
      calendar_id: DEMO_CALENDAR_ID,
      title: "Mid-Sem Examinations (PUT / Sessional II)",
      event_type: "midsem",
      start_date: `${y}-03-29`,
      end_date: `${y}-04-03`,
      stress_weight: 4,
      notes: "30% internal sessional weightage. Two papers on Tuesday.",
    },
    {
      id: `evt_${y}_04_labviva`,
      calendar_id: DEMO_CALENDAR_ID,
      title: "External Practicals & Lab Viva Voce (OS, DBMS, Web Tech)",
      event_type: "viva",
      start_date: `${y}-04-22`,
      end_date: `${y}-04-27`,
      stress_weight: 3,
      notes: "Carry signed lab files and viva notebook.",
    },
    {
      id: `evt_${y}_05_endsem`,
      calendar_id: DEMO_CALENDAR_ID,
      title: "Even Semester End-Sem University Examinations",
      event_type: "endsem",
      start_date: `${y}-05-10`,
      end_date: `${y}-05-25`,
      stress_weight: 5,
      notes: "Admit card required 48h prior. Full 5-unit theory papers.",
    },
    {
      id: `evt_${y}_06_internship`,
      calendar_id: DEMO_CALENDAR_ID,
      title: "Summer Industrial Training & Internship Review",
      event_type: "assignment",
      start_date: `${y}-06-15`,
      end_date: `${y}-06-18`,
      stress_weight: 2,
      notes: "Upload 4-week progress deck.",
    },
    {
      id: `evt_${y}_07_oddsem`,
      calendar_id: DEMO_CALENDAR_ID,
      title: "Odd Semester (Sem V) Orientation & Attendance Lock",
      event_type: "assignment",
      start_date: `${y}-07-26`,
      end_date: `${y}-07-28`,
      stress_weight: 2,
      notes: "75% attendance tracking starts Day 1.",
    },
    {
      id: `evt_${y}_08_indep`,
      calendar_id: DEMO_CALENDAR_ID,
      title: "Independence Day",
      event_type: "holiday",
      start_date: `${y}-08-15`,
      end_date: `${y}-08-15`,
      stress_weight: 0,
    },
    {
      id: `evt_${y}_09_midsem`,
      calendar_id: DEMO_CALENDAR_ID,
      title: "Odd Sem Mid-Term Examinations (CN, Compiler Design, ML)",
      event_type: "midsem",
      start_date: `${y}-09-20`,
      end_date: `${y}-09-25`,
      stress_weight: 4,
      notes: "Covers Units 1–3.",
    },
    {
      id: `evt_${y}_10_diwali`,
      calendar_id: DEMO_CALENDAR_ID,
      title: "Diwali & Govardhan Puja Vacation",
      event_type: "holiday",
      start_date: `${y}-10-27`,
      end_date: `${y}-11-01`,
      stress_weight: 0,
      notes: "Festival break — zero academic stress.",
    },
    {
      id: `evt_${y}_11_viva`,
      calendar_id: DEMO_CALENDAR_ID,
      title: "Mini Project Presentation & External Practicals",
      event_type: "practical",
      start_date: `${y}-11-15`,
      end_date: `${y}-11-19`,
      stress_weight: 3,
      notes: "Live deployment demo + code walkthrough.",
    },
    {
      id: `evt_${y}_12_endsem`,
      calendar_id: DEMO_CALENDAR_ID,
      title: "Odd Semester End-Sem University Examinations",
      event_type: "endsem",
      start_date: `${y}-12-06`,
      end_date: `${y}-12-20`,
      stress_weight: 5,
      notes: "Final university theory schedule.",
    },
  ];
}

export function buildGateEventsForYear(year: number): AcademicEvent[] {
  const y = String(year);
  return [
    {
      id: `evt_gate_${y}_mock1`,
      calendar_id: DEMO_CALENDAR_ID,
      title: `GATE CSE ${y} Subject-Wise Mock Series (Algorithms & OS)`,
      event_type: "midsem",
      start_date: `${y}-01-16`,
      end_date: `${y}-01-19`,
      stress_weight: 4,
    },
    {
      id: `evt_gate_${y}_final`,
      calendar_id: DEMO_CALENDAR_ID,
      title: `GATE ${y} Examination Window`,
      event_type: "exam",
      start_date: `${y}-02-06`,
      end_date: `${y}-02-14`,
      stress_weight: 5,
    },
    {
      id: `evt_gate_${y}_result`,
      calendar_id: DEMO_CALENDAR_ID,
      title: "COAP / CCMT Counselling Document Verification",
      event_type: "assignment",
      start_date: `${y}-04-12`,
      end_date: `${y}-04-15`,
      stress_weight: 2,
    },
    {
      id: `evt_gate_${y}_cat_mock`,
      calendar_id: DEMO_CALENDAR_ID,
      title: "All-India Full Length Mock Sprint (10 Tests)",
      event_type: "midsem",
      start_date: `${y}-09-10`,
      end_date: `${y}-09-18`,
      stress_weight: 4,
    },
    {
      id: `evt_gate_${y}_nov_exam`,
      calendar_id: DEMO_CALENDAR_ID,
      title: "CAT / Placement Aptitude National Test Day",
      event_type: "exam",
      start_date: `${y}-11-28`,
      end_date: `${y}-11-28`,
      stress_weight: 5,
    },
  ];
}

export function buildSeedResolutions(
  year: number = getActiveAcademicYear()
): Resolution[] {
  return [
    {
      id: "res_dsa",
      user_id: DEMO_USER_ID,
      title: "DSA & Competitive Coding (Striver / LeetCode)",
      category: "Placements",
      normal_target_mins: 60,
      maintenance_target_mins: 15,
      current_streak: 24,
      longest_streak: 31,
      is_active: true,
      created_at: `${year}-01-01T06:00:00.000Z`,
    },
    {
      id: "res_sysdesign",
      user_id: DEMO_USER_ID,
      title: "Full-Stack Build & Open Source PRs",
      category: "Engineering",
      normal_target_mins: 45,
      maintenance_target_mins: 10,
      current_streak: 18,
      longest_streak: 22,
      is_active: true,
      created_at: `${year}-01-01T06:00:00.000Z`,
    },
    {
      id: "res_fitness",
      user_id: DEMO_USER_ID,
      title: "Morning Run / Hostel Mobility Session",
      category: "Health",
      normal_target_mins: 35,
      maintenance_target_mins: 10,
      current_streak: 14,
      longest_streak: 19,
      is_active: true,
      created_at: `${year}-01-01T06:00:00.000Z`,
    },
    {
      id: "res_reading",
      user_id: DEMO_USER_ID,
      title: "Technical Reading & Research Papers",
      category: "Depth",
      normal_target_mins: 25,
      maintenance_target_mins: 10,
      current_streak: 9,
      longest_streak: 15,
      is_active: true,
      created_at: `${year}-01-01T06:00:00.000Z`,
    },
  ];
}

export function buildSeedKanbanTasks(year: number): KanbanTask[] {
  const y = String(year);
  return [
    {
      id: "tsk_1",
      title: "Solve 5 Dynamic Programming patterns on Trees",
      subject: "DSA / Placements",
      column: "in_progress",
      due_date: `${y}-03-26`,
      priority: "high",
      estimated_mins: 60,
    },
    {
      id: "tsk_2",
      title: "Revise OS Deadlock & Paging numericals for Sessional II",
      subject: "Operating Systems",
      column: "this_week",
      due_date: `${y}-03-28`,
      priority: "high",
      estimated_mins: 90,
    },
    {
      id: "tsk_3",
      title: "Complete DBMS B+ Tree & Indexing lab record",
      subject: "DBMS Lab",
      column: "this_week",
      due_date: `${y}-03-27`,
      priority: "medium",
      estimated_mins: 45,
    },
    {
      id: "tsk_4",
      title: "Draft Summer Internship resume v3 + GitHub README polish",
      subject: "Career",
      column: "backlog",
      due_date: `${y}-04-10`,
      priority: "medium",
      estimated_mins: 50,
    },
    {
      id: "tsk_5",
      title: "Prepare Viva flashcards for Computer Networks",
      subject: "CN Lab",
      column: "backlog",
      due_date: `${y}-04-20`,
      priority: "low",
      estimated_mins: 35,
    },
    {
      id: "tsk_6",
      title: "Submit Unit 2 Algorithm Analysis assignment",
      subject: "DAA",
      column: "completed",
      due_date: `${y}-03-19`,
      priority: "medium",
      estimated_mins: 40,
    },
  ];
}

export function buildSeedCheckinLogs(year: number): CheckinLog[] {
  const y = String(year);
  return [
    {
      id: "chk_1",
      resolution_id: "res_dsa",
      user_id: DEMO_USER_ID,
      log_date: `${y}-03-20`,
      applied_mode: "normal",
      target_mins: 60,
      status: "done",
      completed_at: `${y}-03-20T16:10:00.000Z`,
    },
    {
      id: "chk_2",
      resolution_id: "res_dsa",
      user_id: DEMO_USER_ID,
      log_date: `${y}-03-21`,
      applied_mode: "normal",
      target_mins: 60,
      status: "done",
      completed_at: `${y}-03-21T15:40:00.000Z`,
    },
    {
      id: "chk_3",
      resolution_id: "res_dsa",
      user_id: DEMO_USER_ID,
      log_date: `${y}-03-22`,
      applied_mode: "normal",
      target_mins: 60,
      status: "done",
      completed_at: `${y}-03-22T17:05:00.000Z`,
    },
    {
      id: "chk_4",
      resolution_id: "res_sysdesign",
      user_id: DEMO_USER_ID,
      log_date: `${y}-03-23`,
      applied_mode: "normal",
      target_mins: 45,
      status: "done",
      completed_at: `${y}-03-23T16:20:00.000Z`,
    },
    {
      id: "chk_5",
      resolution_id: "res_dsa",
      user_id: DEMO_USER_ID,
      log_date: `${y}-03-24`,
      applied_mode: "maintenance",
      target_mins: 15,
      status: "done",
      completed_at: `${y}-03-24T16:50:00.000Z`,
    },
    {
      id: "chk_6",
      resolution_id: "res_fitness",
      user_id: DEMO_USER_ID,
      log_date: `${y}-03-24`,
      applied_mode: "maintenance",
      target_mins: 10,
      status: "done",
      completed_at: `${y}-03-24T02:15:00.000Z`,
    },
  ];
}

export function buildSeedNotificationLogs(year: number): NotificationLog[] {
  const y = String(year);
  return [
    {
      id: "ntf_1",
      user_id: DEMO_USER_ID,
      channel: "telegram",
      slot_key: `${y}-03-24:morning`,
      external_message_id: "tg_msg_90412",
      status: "sent",
      preview_text:
        "Subah bakhair! Exam heat detected (5d away) — switched to Exam Focus Mode (15m light target).",
      sent_at: `${y}-03-24T02:00:05.000Z`,
    },
    {
      id: "ntf_2",
      user_id: DEMO_USER_ID,
      channel: "telegram",
      slot_key: `${y}-03-24:checkin`,
      external_message_id: "tg_msg_90488",
      status: "sent",
      preview_text:
        "Night check-in: Tap Done to lock in your 24-day DSA streak before midnight IST.",
      sent_at: `${y}-03-24T16:00:03.000Z`,
    },
    {
      id: "ntf_3",
      user_id: DEMO_USER_ID,
      channel: "email",
      slot_key: `${y}-03-21:sunday_reset`,
      external_message_id: "res_msg_44821",
      status: "sent",
      preview_text:
        "Sunday Reset Digest: 92% weekly consistency · Mid-Sem starts Mar 29.",
      sent_at: `${y}-03-21T03:30:00.000Z`,
    },
  ];
}

/**
 * Resolves any public calendar slug dynamically (evergreen or year-suffixed,
 * e.g. `btech-sem2`, `btech-sem2-2027`, `btech-sem2-2028`, `gate-cse`, `gate-cse-2028`).
 */
export function resolvePublicCalendarBySlug(
  slug: string,
  fallbackYear: number = getActiveAcademicYear()
): {
  calendar: AcademicCalendar;
  events: AcademicEvent[];
  cloneCount: number;
} | null {
  const normalized = slug.toLowerCase().trim();
  const yearMatch = /-(\d{4})$/.exec(normalized);
  const year = yearMatch ? Number(yearMatch[1]) : fallbackYear;

  if (normalized === "btech-sem2" || normalized.startsWith("btech-sem2-")) {
    return {
      calendar: {
        ...buildDefaultCalendar(year),
        title: `B.Tech Semester · ${year} Calendar`,
        institution: "Engineering Semester Template",
        share_slug: slug,
      },
      events: buildBtechEventsForYear(year),
      cloneCount: 418,
    };
  }

  if (normalized === "gate-cse" || normalized.startsWith("gate-cse-")) {
    return {
      calendar: {
        id: `cal_gate_${year}`,
        owner_id: "usr_gate_mentor",
        title: `GATE CSE ${year} + Placements Sprint`,
        institution: "IIT / NIT Aspirants Collective",
        share_slug: slug,
        is_public: true,
        created_at: `${year - 1}-12-20T06:00:00.000Z`,
      },
      events: buildGateEventsForYear(year),
      cloneCount: 289,
    };
  }

  return null;
}

// Convenient defaults anchored dynamically to the active IST year
const CURRENT_ACTIVE_YEAR = getActiveAcademicYear();
export const DEFAULT_USER_PROFILE = buildDefaultUserProfile(CURRENT_ACTIVE_YEAR);
export const DEFAULT_CALENDAR = buildDefaultCalendar(CURRENT_ACTIVE_YEAR);
export const SEED_BTECH_EVENTS = buildBtechEventsForYear(CURRENT_ACTIVE_YEAR);
export const SEED_GATE_EVENTS = buildGateEventsForYear(CURRENT_ACTIVE_YEAR);
export const SEED_RESOLUTIONS = buildSeedResolutions(CURRENT_ACTIVE_YEAR);
export const SEED_KANBAN_TASKS = buildSeedKanbanTasks(CURRENT_ACTIVE_YEAR);
export const SEED_CHECKIN_LOGS = buildSeedCheckinLogs(CURRENT_ACTIVE_YEAR);
export const SEED_NOTIFICATION_LOGS = buildSeedNotificationLogs(CURRENT_ACTIVE_YEAR);
