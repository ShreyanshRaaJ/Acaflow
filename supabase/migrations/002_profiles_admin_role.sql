-- ============================================================================
-- AcaFlow — Stealth Admin Role & Profiles Migration
-- Safely creates `public.profiles` (or adds `role` if `profiles` already exists),
-- locks down RLS so users cannot self-escalate to `'admin'`, auto-provisions
-- profiles on sign-up, and promotes Sriyanshraj12@gmail.com & shreyanshrjj@gmail.com.
-- ============================================================================

CREATE TABLE IF NOT EXISTS public.profiles (
  id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  email TEXT UNIQUE,
  full_name TEXT,
  role TEXT NOT NULL DEFAULT 'student' CHECK (role IN ('student', 'admin')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- If `public.profiles` already existed without `role`, add it safely
ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS role TEXT NOT NULL DEFAULT 'student';

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'profiles_role_check'
  ) THEN
    ALTER TABLE public.profiles
      ADD CONSTRAINT profiles_role_check CHECK (role IN ('student', 'admin'));
  END IF;
END $$;

CREATE INDEX IF NOT EXISTS idx_profiles_role
  ON public.profiles (role);

-- Backfill profiles for any existing auth.users rows
INSERT INTO public.profiles (id, email, full_name, role)
SELECT
  u.id,
  u.email,
  COALESCE(u.raw_user_meta_data->>'full_name', u.raw_user_meta_data->>'name', split_part(u.email, '@', 1)),
  CASE
    WHEN lower(u.email) IN ('sriyanshraj12@gmail.com', 'shreyanshrjj@gmail.com') THEN 'admin'
    ELSE 'student'
  END
FROM auth.users u
ON CONFLICT (id) DO NOTHING;

-- Auto-create profile row on every new Supabase Auth / Google OAuth sign-up
CREATE OR REPLACE FUNCTION public.handle_new_auth_user_profile()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  INSERT INTO public.profiles (id, email, full_name, role)
  VALUES (
    NEW.id,
    NEW.email,
    COALESCE(NEW.raw_user_meta_data->>'full_name', NEW.raw_user_meta_data->>'name', split_part(NEW.email, '@', 1)),
    CASE
      WHEN lower(NEW.email) IN ('sriyanshraj12@gmail.com', 'shreyanshrjj@gmail.com') THEN 'admin'
      ELSE 'student'
    END
  )
  ON CONFLICT (id) DO NOTHING;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS on_auth_user_created_profile ON auth.users;
CREATE TRIGGER on_auth_user_created_profile
  AFTER INSERT ON auth.users
  FOR EACH ROW
  EXECUTE FUNCTION public.handle_new_auth_user_profile();

-- Row Level Security: users can read their own profile; only service role / SQL can change `role`
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "profiles_select_own" ON public.profiles;
CREATE POLICY "profiles_select_own"
  ON public.profiles FOR SELECT
  USING (auth.uid() = id);

DROP POLICY IF EXISTS "profiles_update_own_non_role" ON public.profiles;
CREATE POLICY "profiles_update_own_non_role"
  ON public.profiles FOR UPDATE
  USING (auth.uid() = id)
  WITH CHECK (
    auth.uid() = id
    AND role = (SELECT p.role FROM public.profiles p WHERE p.id = auth.uid())
  );

-- Promote both designated admin emails immediately if already present
UPDATE public.profiles
SET role = 'admin'
WHERE lower(email) IN ('sriyanshraj12@gmail.com', 'shreyanshrjj@gmail.com');
