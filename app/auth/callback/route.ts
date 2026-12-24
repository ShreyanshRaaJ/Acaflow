import { NextRequest, NextResponse } from "next/server";
import { createServerClient } from "@supabase/ssr";
import { getSupabaseAdminClient } from "@/lib/supabase";
import { getAppUrl } from "@/lib/app-url";

/**
 * Server-side Supabase OAuth Callback (`GET /auth/callback`).
 *
 * 1. Exchanges `?code=` for a Supabase session and attaches session cookies
 *    to the redirect response via `@supabase/ssr`.
 * 2. Ensures `public.users` and `public.profiles` rows exist (never overwriting
 *    an existing `profiles.role`).
 * 3. Queries `profiles.role` (defaulting to `'student'`).
 * 4. Stealth auto-redirect:
 *    - `role === 'admin'` -> `/admin`
 *    - otherwise          -> `/dashboard`
 */
export async function GET(req: NextRequest) {
  const requestUrl = new URL(req.url);
  const code = requestUrl.searchParams.get("code");
  const oauthError = requestUrl.searchParams.get("error");
  const oauthErrorDesc = requestUrl.searchParams.get("error_description");

  const isLocal = requestUrl.hostname === "localhost";
  const baseOrigin = isLocal ? requestUrl.origin : getAppUrl();

  if (oauthError) {
    console.error("[auth/callback] OAuth error:", oauthError, oauthErrorDesc);
    const errTarget = new URL("/dashboard", baseOrigin);
    errTarget.searchParams.set("auth_error", oauthErrorDesc || oauthError);
    return NextResponse.redirect(errTarget);
  }

  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim();
  const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY?.trim();

  if (!supabaseUrl || !supabaseAnonKey || !code) {
    return NextResponse.redirect(new URL("/dashboard", baseOrigin));
  }

  const pendingCookies: Array<{
    name: string;
    value: string;
    options?: Record<string, unknown>;
  }> = [];

  const supabase = createServerClient(supabaseUrl, supabaseAnonKey, {
    cookies: {
      getAll() {
        return req.cookies.getAll();
      },
      setAll(cookiesToSet) {
        for (const cookie of cookiesToSet) {
          pendingCookies.push({
            name: cookie.name,
            value: cookie.value,
            options: cookie.options as Record<string, unknown> | undefined,
          });
        }
      },
    },
  });

  const { data: exchangeData, error: exchangeError } =
    await supabase.auth.exchangeCodeForSession(code);

  if (exchangeError || !exchangeData.user) {
    console.error(
      "[auth/callback] exchangeCodeForSession failed:",
      exchangeError?.message
    );
    const errTarget = new URL("/dashboard", baseOrigin);
    if (exchangeError?.message) {
      errTarget.searchParams.set("auth_error", exchangeError.message);
    }
    return NextResponse.redirect(errTarget);
  }

  const user = exchangeData.user;
  const fullName =
    (user.user_metadata?.full_name as string | undefined) ||
    (user.user_metadata?.name as string | undefined) ||
    user.email?.split("@")[0] ||
    "Student";
  const email = user.email || `${user.id}@acaflow.clusterdigital.in`;

  // Ensure `public.users` & `public.profiles` rows exist without overwriting `profiles.role`
  const adminClient = getSupabaseAdminClient();
  const dbClient = adminClient ?? supabase;

  const { error: userUpsertErr } = await dbClient.from("users").upsert(
    {
      id: user.id,
      email,
      full_name: fullName,
      timezone: "Asia/Kolkata",
    },
    { onConflict: "id" }
  );
  if (userUpsertErr) {
    console.error(
      "[auth/callback] public.users upsert warning:",
      userUpsertErr.message
    );
  }

  // Insert profile row only if missing (`ignoreDuplicates: true` protects existing `role = 'admin'`)
  const { error: profileInsertErr } = await dbClient.from("profiles").upsert(
    {
      id: user.id,
      email,
      full_name: fullName,
      role: "student",
    },
    { onConflict: "id", ignoreDuplicates: true }
  );
  if (profileInsertErr) {
    console.error(
      "[auth/callback] public.profiles ensure warning:",
      profileInsertErr.message
    );
  }

  // Query `role` from `public.profiles` (defaulting to `'student'`)
  let role: "student" | "admin" = "student";
  const { data: profileRow, error: profileReadErr } = await dbClient
    .from("profiles")
    .select("role")
    .eq("id", user.id)
    .maybeSingle();

  if (profileReadErr) {
    console.error(
      "[auth/callback] public.profiles role query error:",
      profileReadErr.message
    );
  } else if (profileRow?.role === "admin") {
    role = "admin";
  }

  const destinationPath = role === "admin" ? "/admin" : "/dashboard";
  const redirectRes = NextResponse.redirect(
    new URL(destinationPath, baseOrigin)
  );

  for (const c of pendingCookies) {
    redirectRes.cookies.set(c.name, c.value, c.options);
  }

  return redirectRes;
}
