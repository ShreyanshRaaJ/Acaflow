import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { NextResponse } from "next/server";
import { createServerClient } from "@supabase/ssr";
import type { SupabaseClient, User } from "@supabase/supabase-js";
import { getSupabaseAdminClient } from "@/lib/supabase";

export type UserRole = "student" | "admin";

export const GLOBAL_EVENTS_SLUG = "global-academic-updates";

export interface AuthenticatedProfile {
  user: User;
  role: UserRole;
  email: string;
  fullName: string;
}

export async function createSupabaseServerClient(): Promise<SupabaseClient | null> {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim();
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY?.trim();
  if (!url || !anonKey) return null;

  const cookieStore = await cookies();

  return createServerClient(url, anonKey, {
    cookies: {
      getAll() {
        return cookieStore.getAll();
      },
      setAll(cookiesToSet) {
        try {
          for (const { name, value, options } of cookiesToSet) {
            cookieStore.set(name, value, options);
          }
        } catch {
          // Server Components cannot mutate cookies directly; middleware handles refresh
        }
      },
    },
  });
}

/**
 * Verifies the current authenticated Supabase user on the server (using `getUser()`,
 * never trusting spoofable client cookies) and reads `role` from `public.profiles`
 * (defaulting to `'student'`).
 */
export async function getServerAuthUserAndRole(): Promise<AuthenticatedProfile | null> {
  const supabase = await createSupabaseServerClient();
  if (!supabase) return null;

  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError || !user) {
    return null;
  }

  // Read `role` from `public.profiles` (prefer user-scoped RLS client; fall back to service client if needed)
  let role: UserRole = "student";
  let fullName =
    (user.user_metadata?.full_name as string | undefined) ||
    (user.user_metadata?.name as string | undefined) ||
    user.email?.split("@")[0] ||
    "Student";

  const { data: profile, error: profileErr } = await supabase
    .from("profiles")
    .select("role, full_name")
    .eq("id", user.id)
    .maybeSingle();

  if (!profileErr && profile) {
    if (profile.role === "admin") role = "admin";
    if (typeof profile.full_name === "string" && profile.full_name.trim()) {
      fullName = profile.full_name.trim();
    }
  } else {
    const adminClient = getSupabaseAdminClient();
    if (adminClient) {
      const { data: adminProfile } = await adminClient
        .from("profiles")
        .select("role, full_name")
        .eq("id", user.id)
        .maybeSingle();
      if (adminProfile?.role === "admin") {
        role = "admin";
      }
      if (
        typeof adminProfile?.full_name === "string" &&
        adminProfile.full_name.trim()
      ) {
        fullName = adminProfile.full_name.trim();
      }
    }
  }

  return {
    user,
    role,
    email: user.email || "",
    fullName,
  };
}

/**
 * Server-side stealth guard for `/admin` routes.
 * Silently redirects unauthenticated users or non-admins (`role !== 'admin'`)
 * straight to `/dashboard` before any admin UI is rendered.
 */
export async function requireAdminUser(): Promise<AuthenticatedProfile> {
  const auth = await getServerAuthUserAndRole();
  if (!auth || auth.role !== "admin") {
    redirect("/dashboard");
  }
  return auth;
}

/**
 * Server-side guard for every `/api/admin/*` route.
 * Must be awaited BEFORE instantiating `SUPABASE_SERVICE_ROLE_KEY`.
 * Returns HTTP 404 (stealth) if unauthenticated or `role !== 'admin'`.
 */
export async function verifyAdminApiSession(): Promise<
  | { ok: true; auth: AuthenticatedProfile }
  | { ok: false; response: NextResponse }
> {
  const auth = await getServerAuthUserAndRole();
  if (!auth || auth.role !== "admin") {
    return {
      ok: false,
      response: NextResponse.json({ error: "Not found" }, { status: 404 }),
    };
  }
  return { ok: true, auth };
}
