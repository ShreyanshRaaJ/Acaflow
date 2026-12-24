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
  } | null;

  const userId = body?.userId?.trim() || "";
  if (!UUID_REGEX.test(userId)) {
    return NextResponse.json(
      { ok: false, error: "Invalid userId." },
      { status: 400 }
    );
  }

  // 2. Service-role mutation
  const supabase = getSupabaseAdminClient();
  if (!supabase) {
    return NextResponse.json(
      { ok: false, error: "SUPABASE_SERVICE_ROLE_KEY is not configured." },
      { status: 503 }
    );
  }

  const { error } = await supabase
    .from("users")
    .update({ telegram_chat_id: null })
    .eq("id", userId);

  if (error) {
    console.error("[api/admin/users/unlink-telegram] Error:", error);
    return NextResponse.json(
      { ok: false, error: error.message },
      { status: 500 }
    );
  }

  return NextResponse.json({ ok: true, userId, unlinked: true });
}
