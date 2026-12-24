import { NextRequest, NextResponse } from "next/server";
import { verifyAdminApiSession } from "@/lib/supabase-server";
import { getSupabaseAdminClient } from "@/lib/supabase";
import { sendTelegramTextMessage } from "@/lib/messaging";
import { getAppUrl } from "@/lib/app-url";

export async function POST(req: NextRequest) {
  // 1. Verify authenticated Supabase session + profiles.role === 'admin' FIRST
  const guard = await verifyAdminApiSession();
  if (!guard.ok) return guard.response;

  const body = (await req.json().catch(() => null)) as {
    message?: string;
    target?: "all" | "self";
  } | null;

  const message = body?.message?.trim() || "";
  const target = body?.target === "self" ? "self" : "all";

  if (!message || message.length > 3000) {
    return NextResponse.json(
      { ok: false, error: "Broadcast message must be 1–3000 characters." },
      { status: 400 }
    );
  }

  // 2. Service-role lookup of Telegram-linked recipients
  const supabase = getSupabaseAdminClient();
  if (!supabase) {
    return NextResponse.json(
      { ok: false, error: "SUPABASE_SERVICE_ROLE_KEY is not configured." },
      { status: 503 }
    );
  }

  let query = supabase
    .from("users")
    .select("id, email, full_name, telegram_chat_id")
    .not("telegram_chat_id", "is", null);

  if (target === "self") {
    query = query.eq("id", guard.auth.user.id);
  }

  const { data: recipients, error: queryErr } = await query;
  if (queryErr) {
    console.error("[api/admin/telegram-broadcast] Query error:", queryErr);
    return NextResponse.json(
      { ok: false, error: queryErr.message },
      { status: 500 }
    );
  }

  const list = (recipients ?? []) as Array<{
    id: string;
    email: string;
    full_name: string | null;
    telegram_chat_id: string;
  }>;

  const slotKey = `broadcast:${Date.now()}`;
  const appUrl = getAppUrl();
  let sentCount = 0;
  let failedCount = 0;
  const failures: Array<{ userId: string; error: string }> = [];

  for (const recipient of list) {
    const res = await sendTelegramTextMessage({
      chatId: recipient.telegram_chat_id,
      text: `📢 AcaFlow Announcement\n\n${message}`,
      inlineKeyboard: [[{ text: "Open AcaFlow", url: `${appUrl}/dashboard` }]],
    });

    if (res.ok) {
      sentCount += 1;
    } else {
      failedCount += 1;
      failures.push({
        userId: recipient.id,
        error: res.error || "Telegram send failed",
      });
    }

    await supabase.from("notification_logs").insert({
      user_id: recipient.id,
      channel: "telegram",
      slot_key: slotKey,
      external_message_id: res.externalMessageId || null,
      status: res.status,
      sent_at: new Date().toISOString(),
    });
  }

  return NextResponse.json({
    ok: true,
    target,
    slotKey,
    totalTargets: list.length,
    sentCount,
    failedCount,
    failures,
  });
}
