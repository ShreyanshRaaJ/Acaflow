import { NextResponse } from "next/server";
import {
  GLOBAL_EVENTS_SLUG,
  verifyAdminApiSession,
} from "@/lib/supabase-server";
import { getSupabaseAdminClient } from "@/lib/supabase";
import { getCronDispatchUrl, getTelegramWebhookUrl } from "@/lib/app-url";

export const dynamic = "force-dynamic";

export async function GET() {
  // 1. Always verify authenticated Supabase session + profiles.role === 'admin' FIRST
  const guard = await verifyAdminApiSession();
  if (!guard.ok) return guard.response;

  // 2. Only now instantiate service-role client
  const supabase = getSupabaseAdminClient();
  if (!supabase) {
    return NextResponse.json(
      { ok: false, error: "SUPABASE_SERVICE_ROLE_KEY is not configured." },
      { status: 503 }
    );
  }

  try {
    const [
      profilesRes,
      usersRes,
      calendarsRes,
      resolutionsRes,
      notifsRes,
      globalCalRes,
    ] = await Promise.all([
      supabase
        .from("profiles")
        .select("id, email, full_name, role, created_at")
        .order("created_at", { ascending: false })
        .limit(200),
      supabase
        .from("users")
        .select(
          "id, email, full_name, telegram_chat_id, whatsapp_phone, reminder_channel, morning_time, checkin_time, tone_preset, created_at"
        )
        .order("created_at", { ascending: false })
        .limit(200),
      supabase
        .from("academic_calendars")
        .select("id, title, institution, share_slug, is_public, created_at")
        .order("created_at", { ascending: false })
        .limit(100),
      supabase
        .from("resolutions")
        .select("id, is_active", { count: "exact", head: true })
        .eq("is_active", true),
      supabase
        .from("notification_logs")
        .select(
          "id, user_id, channel, slot_key, external_message_id, status, sent_at"
        )
        .order("sent_at", { ascending: false })
        .limit(50),
      supabase
        .from("academic_calendars")
        .select("id, title, share_slug")
        .eq("share_slug", GLOBAL_EVENTS_SLUG)
        .maybeSingle(),
    ]);

    const profiles = (profilesRes.data ?? []) as Array<{
      id: string;
      email: string | null;
      full_name: string | null;
      role: "student" | "admin";
      created_at: string;
    }>;

    const users = (usersRes.data ?? []) as Array<{
      id: string;
      email: string;
      full_name: string | null;
      telegram_chat_id: string | null;
      whatsapp_phone: string | null;
      reminder_channel: string | null;
      morning_time: string | null;
      checkin_time: string | null;
      tone_preset: string | null;
      created_at: string;
    }>;

    let globalEvents: Array<{
      id: string;
      calendar_id: string;
      title: string;
      event_type: string;
      start_date: string;
      end_date: string;
      stress_weight: number;
    }> = [];

    if (globalCalRes.data?.id) {
      const { data: evts } = await supabase
        .from("academic_events")
        .select("id, calendar_id, title, event_type, start_date, end_date, stress_weight")
        .eq("calendar_id", globalCalRes.data.id)
        .order("start_date", { ascending: true });
      globalEvents = (evts ?? []) as typeof globalEvents;
    }

    const usersById = new Map(users.map((u) => [u.id, u]));

    const directory = profiles.map((p) => {
      const u = usersById.get(p.id);
      return {
        id: p.id,
        email: p.email || u?.email || "",
        fullName: p.full_name || u?.full_name || "Student",
        role: p.role,
        telegramChatId: u?.telegram_chat_id ?? null,
        telegramLinked: Boolean(u?.telegram_chat_id),
        channel: u?.reminder_channel || "telegram",
        morningTime: u?.morning_time?.slice(0, 5) || "07:30",
        checkinTime: u?.checkin_time?.slice(0, 5) || "21:30",
        createdAt: p.created_at,
      };
    });

    const calendars = calendarsRes.data ?? [];
    const publicCalendars = calendars.filter((c) => c.is_public).length;
    const telegramLinkedCount = users.filter((u) =>
      Boolean(u.telegram_chat_id)
    ).length;
    const activeRemindersCount = users.filter(
      (u) =>
        Boolean(u.telegram_chat_id) ||
        Boolean(u.whatsapp_phone) ||
        u.reminder_channel === "email"
    ).length;
    const recentNotifications = notifsRes.data ?? [];
    const recentCronRunsCount = recentNotifications.filter(
      (n) => !String(n.slot_key || "").startsWith("broadcast:")
    ).length;

    return NextResponse.json({
      ok: true,
      metrics: {
        totalProfiles: profiles.length,
        telegramLinkedCount,
        activeRemindersCount,
        recentCronRunsCount,
        publicCalendars,
        totalCalendars: calendars.length,
        activeResolutions: resolutionsRes.count ?? 0,
      },
      endpoints: {
        telegramBotUsername: (
          process.env.NEXT_PUBLIC_TELEGRAM_BOT_USERNAME?.trim() ||
          "Acaflow_cluster_bot"
        ).replace(/^@/, ""),
        telegramWebhookUrl: getTelegramWebhookUrl(),
        cronDispatchUrl: getCronDispatchUrl(),
        telegramBotConfigured: Boolean(process.env.TELEGRAM_BOT_TOKEN?.trim()),
        cronSecretConfigured: Boolean(process.env.CRON_SECRET?.trim()),
        geminiConfigured: Boolean(process.env.GEMINI_API_KEY?.trim()),
        geminiModel: process.env.GEMINI_MODEL?.trim() || "gemini-2.5-flash",
      },
      directory,
      globalEvents,
      recentNotifications,
    });
  } catch (err) {
    console.error("[api/admin/overview] Error:", err);
    return NextResponse.json(
      {
        ok: false,
        error: err instanceof Error ? err.message : "Overview query failed",
      },
      { status: 500 }
    );
  }
}
