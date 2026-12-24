import { NextRequest, NextResponse } from "next/server";
import { verifyAdminApiSession } from "@/lib/supabase-server";
import { getSupabaseAdminClient } from "@/lib/supabase";

const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export async function POST(req: NextRequest) {
  // 1. Verify authenticated Supabase session + profiles.role === 'admin' FIRST
  const guard = await verifyAdminApiSession();
  if (!guard.ok) return guard.response;

  const body = (await req.json().catch(() => null)) as {
    userId?: string;
    role?: string;
  } | null;

  const userId = body?.userId?.trim() || "";
  const nextRole = body?.role;

  if (!UUID_REGEX.test(userId) || (nextRole !== "student" && nextRole !== "admin")) {
    return NextResponse.json(
      { ok: false, error: "Invalid userId or role." },
      { status: 400 }
    );
  }

  // Prevent accidentally locking yourself out of the console
  if (userId === guard.auth.user.id && nextRole !== "admin") {
    return NextResponse.json(
      { ok: false, error: "You cannot demote your own active session." },
      { status: 400 }
    );
  }

  // 2. Service role mutation
  const supabase = getSupabaseAdminClient();
  if (!supabase) {
    return NextResponse.json(
      { ok: false, error: "SUPABASE_SERVICE_ROLE_KEY is not configured." },
      { status: 503 }
    );
  }

  const { data, error } = await supabase
    .from("profiles")
    .update({ role: nextRole })
    .eq("id", userId)
    .select("id, email, full_name, role")
    .maybeSingle();

  if (error) {
    console.error("[api/admin/users/role] Update failed:", error);
    return NextResponse.json(
      { ok: false, error: error.message },
      { status: 500 }
    );
  }

  return NextResponse.json({ ok: true, profile: data });
}
