-- ============================================================================
-- AcaFlow 2027 — Initial PostgreSQL / Supabase Migration
-- Includes all 6 core tables, indexes, foreign keys, CHECK & UNIQUE constraints,
-- and Row Level Security (RLS) policies.
-- ============================================================================

CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- ----------------------------------------------------------------------------
-- 1. users
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.users (
  id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  email TEXT NOT NULL UNIQUE,
  full_name TEXT NOT NULL DEFAULT 'Student',
  timezone TEXT NOT NULL DEFAULT 'Asia/Kolkata',
  telegram_chat_id TEXT UNIQUE,
  whatsapp_phone TEXT,
  reminder_channel TEXT NOT NULL DEFAULT 'telegram'
    CHECK (reminder_channel IN ('telegram', 'whatsapp', 'email')),
  morning_time TIME NOT NULL DEFAULT '07:30:00',
  checkin_time TIME NOT NULL DEFAULT '21:30:00',
  tone_preset TEXT NOT NULL DEFAULT 'chill_dost'
    CHECK (tone_preset IN ('strict_mentor', 'chill_dost', 'minimalist')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_users_telegram_chat_id
  ON public.users (telegram_chat_id)
  WHERE telegram_chat_id IS NOT NULL;

CREATE INDEX IF NOT EXISTS idx_users_reminder_schedule
  ON public.users (timezone, morning_time, checkin_time);

-- ----------------------------------------------------------------------------
-- 2. academic_calendars
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.academic_calendars (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_id UUID NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  institution TEXT NOT NULL DEFAULT 'B.Tech / AKTU',
  share_slug TEXT NOT NULL UNIQUE,
  is_public BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_academic_calendars_owner
  ON public.academic_calendars (owner_id);

CREATE INDEX IF NOT EXISTS idx_academic_calendars_public_slug
  ON public.academic_calendars (share_slug)
  WHERE is_public = TRUE;

-- ----------------------------------------------------------------------------
-- 3. academic_events
-- Weights: holiday = 0, assignment = 2, viva = 3, midsem = 4, exam/endsem = 5
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.academic_events (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  calendar_id UUID NOT NULL REFERENCES public.academic_calendars(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  event_type TEXT NOT NULL
    CHECK (event_type IN ('holiday', 'assignment', 'viva', 'practical', 'midsem', 'exam', 'endsem')),
  start_date DATE NOT NULL,
  end_date DATE NOT NULL,
  stress_weight SMALLINT NOT NULL CHECK (stress_weight >= 0 AND stress_weight <= 5),
  CONSTRAINT chk_academic_events_date_order CHECK (end_date >= start_date)
);

CREATE INDEX IF NOT EXISTS idx_academic_events_calendar_dates
  ON public.academic_events (calendar_id, start_date, end_date);

CREATE INDEX IF NOT EXISTS idx_academic_events_stress
  ON public.academic_events (calendar_id, stress_weight DESC);

-- ----------------------------------------------------------------------------
-- 4. resolutions
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.resolutions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  normal_target_mins INTEGER NOT NULL CHECK (normal_target_mins > 0 AND normal_target_mins <= 600),
  maintenance_target_mins INTEGER NOT NULL CHECK (maintenance_target_mins > 0 AND maintenance_target_mins <= normal_target_mins),
  current_streak INTEGER NOT NULL DEFAULT 0 CHECK (current_streak >= 0),
  longest_streak INTEGER NOT NULL DEFAULT 0 CHECK (longest_streak >= 0),
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_resolutions_user_active
  ON public.resolutions (user_id, is_active);

-- ----------------------------------------------------------------------------
-- 5. checkin_logs
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.checkin_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  resolution_id UUID NOT NULL REFERENCES public.resolutions(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  log_date DATE NOT NULL,
  applied_mode TEXT NOT NULL CHECK (applied_mode IN ('normal', 'maintenance')),
  target_mins INTEGER NOT NULL CHECK (target_mins > 0),
  status TEXT NOT NULL DEFAULT 'pending'
    CHECK (status IN ('pending', 'done', 'shifted', 'skipped')),
  completed_at TIMESTAMPTZ,
  CONSTRAINT uq_checkin_logs_resolution_date UNIQUE (resolution_id, log_date)
);

CREATE INDEX IF NOT EXISTS idx_checkin_logs_user_date
  ON public.checkin_logs (user_id, log_date DESC);

-- ----------------------------------------------------------------------------
-- 6. notification_logs
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.notification_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  channel TEXT NOT NULL CHECK (channel IN ('telegram', 'whatsapp', 'email')),
  slot_key TEXT NOT NULL,
  external_message_id TEXT,
  status TEXT NOT NULL CHECK (status IN ('sent', 'simulated', 'failed', 'skipped_duplicate')),
  sent_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT uq_notification_logs_user_slot UNIQUE (user_id, slot_key)
);

CREATE INDEX IF NOT EXISTS idx_notification_logs_user_sent
  ON public.notification_logs (user_id, sent_at DESC);

-- ============================================================================
-- Row Level Security (RLS)
-- ============================================================================
ALTER TABLE public.users ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.academic_calendars ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.academic_events ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.resolutions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.checkin_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.notification_logs ENABLE ROW LEVEL SECURITY;

-- users policies
CREATE POLICY "users_select_own"
  ON public.users FOR SELECT
  USING (auth.uid() = id);

CREATE POLICY "users_insert_own"
  ON public.users FOR INSERT
  WITH CHECK (auth.uid() = id);

CREATE POLICY "users_update_own"
  ON public.users FOR UPDATE
  USING (auth.uid() = id)
  WITH CHECK (auth.uid() = id);

-- academic_calendars policies
CREATE POLICY "calendars_select_own_or_public"
  ON public.academic_calendars FOR SELECT
  USING (owner_id = auth.uid() OR is_public = TRUE);

CREATE POLICY "calendars_insert_own"
  ON public.academic_calendars FOR INSERT
  WITH CHECK (owner_id = auth.uid());

CREATE POLICY "calendars_update_own"
  ON public.academic_calendars FOR UPDATE
  USING (owner_id = auth.uid())
  WITH CHECK (owner_id = auth.uid());

CREATE POLICY "calendars_delete_own"
  ON public.academic_calendars FOR DELETE
  USING (owner_id = auth.uid());

-- academic_events policies
CREATE POLICY "events_select_own_or_public_calendar"
  ON public.academic_events FOR SELECT
  USING (
    EXISTS (
      SELECT 1 FROM public.academic_calendars c
      WHERE c.id = academic_events.calendar_id
        AND (c.owner_id = auth.uid() OR c.is_public = TRUE)
    )
  );

CREATE POLICY "events_mutate_own_calendar"
  ON public.academic_events FOR ALL
  USING (
    EXISTS (
      SELECT 1 FROM public.academic_calendars c
      WHERE c.id = academic_events.calendar_id
        AND c.owner_id = auth.uid()
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.academic_calendars c
      WHERE c.id = academic_events.calendar_id
        AND c.owner_id = auth.uid()
    )
  );

-- resolutions policies
CREATE POLICY "resolutions_all_own"
  ON public.resolutions FOR ALL
  USING (user_id = auth.uid())
  WITH CHECK (user_id = auth.uid());

-- checkin_logs policies
CREATE POLICY "checkin_logs_all_own"
  ON public.checkin_logs FOR ALL
  USING (user_id = auth.uid())
  WITH CHECK (user_id = auth.uid());

-- notification_logs policies
CREATE POLICY "notification_logs_select_own"
  ON public.notification_logs FOR SELECT
  USING (user_id = auth.uid());
