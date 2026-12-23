export type EventType =
  | "holiday"
  | "assignment"
  | "viva"
  | "midsem"
  | "exam"
  | "endsem"
  | "practical";

export type StressWeight = 0 | 1 | 2 | 3 | 4 | 5;

export type AppliedMode = "normal" | "maintenance";

export type CheckinStatus = "pending" | "done" | "shifted" | "skipped";

export type ReminderChannel = "telegram" | "whatsapp" | "email";

export type TonePreset = "strict_mentor" | "chill_dost" | "minimalist";

export type KanbanColumnId =
  | "backlog"
  | "this_week"
  | "in_progress"
  | "completed";

export interface UserProfile {
  id: string;
  email: string;
  full_name: string;
  institution: string;
  semester_label: string;
  timezone: string; // Default: "Asia/Kolkata"
  telegram_chat_id: string | null;
  telegram_username: string | null;
  whatsapp_phone: string | null;
  reminder_channel: ReminderChannel;
  whatsapp_enabled: boolean;
  email_digest_enabled: boolean;
  morning_time: string; // HH:MM IST, e.g. "07:30"
  checkin_time: string; // HH:MM IST, e.g. "21:30"
  tone_preset: TonePreset;
  custom_template: string;
  created_at: string;
}

export interface AcademicCalendar {
  id: string;
  owner_id: string;
  title: string;
  institution: string;
  share_slug: string;
  is_public: boolean;
  created_at: string;
}

export interface AcademicEvent {
  id: string;
  calendar_id: string;
  title: string;
  event_type: EventType;
  start_date: string; // YYYY-MM-DD
  end_date: string; // YYYY-MM-DD
  stress_weight: StressWeight;
  notes?: string;
}

export interface Resolution {
  id: string;
  user_id: string;
  title: string;
  category: string;
  normal_target_mins: number;
  maintenance_target_mins: number;
  current_streak: number;
  longest_streak: number;
  is_active: boolean;
  created_at: string;
}

export interface CheckinLog {
  id: string;
  resolution_id: string;
  user_id: string;
  log_date: string; // YYYY-MM-DD
  applied_mode: AppliedMode;
  target_mins: number;
  status: CheckinStatus;
  completed_at: string | null;
}

export interface NotificationLog {
  id: string;
  user_id: string;
  channel: ReminderChannel;
  slot_key: string; // e.g., "2027-03-14:morning"
  external_message_id: string | null;
  status: "sent" | "simulated" | "failed" | "skipped_duplicate";
  preview_text?: string;
  sent_at: string;
}

export interface KanbanTask {
  id: string;
  title: string;
  subject: string;
  column: KanbanColumnId;
  due_date: string;
  priority: "low" | "medium" | "high";
  estimated_mins: number;
}

export interface ExamStressSnapshot {
  referenceDate: string; // YYYY-MM-DD
  windowEndDate: string; // YYYY-MM-DD (+5 days)
  maxStress: number;
  totalStress: number;
  mode: AppliedMode;
  reason: string;
  activeEvents: AcademicEvent[];
  nextMajorEvent: AcademicEvent | null;
  daysUntilNextMajor: number | null;
  stressScorePercent: number; // 0-100 visual meter
}

export interface DailyResolutionPlan {
  resolution: Resolution;
  appliedMode: AppliedMode;
  targetMins: number;
  savedMins: number;
  reason: string;
}

export interface ParsedCalendarEvent {
  title: string;
  event_type: EventType;
  start_date: string;
  end_date: string;
  stress_weight: StressWeight;
  confidence?: number;
}

export interface BrandAssetAvailability {
  hasHeroVisual: boolean;
  hasOgBanner: boolean;
  hasBrandAccent: boolean;
}
