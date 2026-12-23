import { NextRequest, NextResponse } from "next/server";
import { getSupabaseBrowserClient } from "@/lib/supabase";

/**
 * Supabase Google OAuth Callback Route.
 * Exchanges the OAuth authorization code for a Supabase session and redirects
 * cleanly to `/dashboard`. Falls back cleanly in local demo mode.
 */
export async function GET(req: NextRequest) {
  const { searchParams, origin } = new URL(req.url);
  const code = searchParams.get("code");
  const next = searchParams.get("next") || "/dashboard";
  const safeNext = next.startsWith("/") ? next : "/dashboard";

  if (code) {
    const supabase = getSupabaseBrowserClient();
    if (supabase) {
      await supabase.auth.exchangeCodeForSession(code).catch(() => {
        // Non-fatal fallback
      });
    }
  }

  return NextResponse.redirect(`${origin}${safeNext}`);
}
