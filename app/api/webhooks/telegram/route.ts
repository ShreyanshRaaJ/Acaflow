import { NextRequest, NextResponse } from "next/server";
import {
  consumeTelegramLinkToken,
  updateCheckinAndStreakInServerStore,
} from "@/lib/server-store";
import {
  answerTelegramCallbackQuery,
  editTelegramMessageText,
} from "@/lib/messaging";
import { getSupabaseAdminClient } from "@/lib/supabase";

interface TelegramUpdate {
  update_id?: number;
  message?: {
    message_id: number;
    text?: string;
    chat: { id: number; username?: string };
    from?: { id: number; username?: string; first_name?: string };
  };
  callback_query?: {
    id: string;
    data?: string;
    from: { id: number; username?: string };
    message?: {
      message_id: number;
      text?: string;
      chat: { id: number };
    };
  };
}

export async function POST(req: NextRequest) {
  const expectedSecret = process.env.TELEGRAM_WEBHOOK_SECRET;
  const providedSecret = req.headers.get("x-telegram-bot-api-secret-token");

  if (expectedSecret && providedSecret !== expectedSecret) {
    return NextResponse.json(
      { ok: false, error: "Invalid Telegram webhook secret token." },
      { status: 401 }
    );
  }

  const update = (await req.json().catch(() => null)) as TelegramUpdate | null;
  if (!update) {
    return NextResponse.json(
      { ok: false, error: "Malformed Telegram update payload." },
      { status: 400 }
    );
  }

  // 1. Handle `/start <TOKEN>` deep-link pairing
  if (update.message?.text?.startsWith("/start")) {
    const parts = update.message.text.trim().split(/\s+/);
    const token = parts[1];
    const chatId = String(update.message.chat.id);
    const username =
      update.message.from?.username ?? update.message.chat.username;

    if (!token) {
      return NextResponse.json({
        ok: true,
        handled: "start_without_token",
        message:
          "Open AcaFlow -> Reminders Studio to generate a 10-minute pairing link.",
      });
    }

    const paired = consumeTelegramLinkToken(token, chatId, username);
    if (!paired.ok || !paired.user) {
      return NextResponse.json(
        { ok: false, handled: "start_token_rejected", error: paired.reason },
        { status: 400 }
      );
    }

    const supabase = getSupabaseAdminClient();
    if (supabase) {
      await supabase
        .from("users")
        .update({ telegram_chat_id: chatId })
        .eq("id", paired.user.id);
    }

    return NextResponse.json({
      ok: true,
      handled: "telegram_linked",
      userId: paired.user.id,
      telegramChatId: chatId,
    });
  }

  // 2. Handle inline button callbacks: done:<log_id> | shift:<log_id> | skip:<log_id>
  if (update.callback_query?.data) {
    const cb = update.callback_query;
    const [rawAction, logId] = (cb.data ?? "").split(":");

    if (
      !logId ||
      (rawAction !== "done" && rawAction !== "shift" && rawAction !== "skip")
    ) {
      return NextResponse.json(
        { ok: false, error: "Unsupported callback_data format." },
        { status: 400 }
      );
    }

    const result = updateCheckinAndStreakInServerStore(logId, rawAction);
    if (!result.ok || !result.log) {
      return NextResponse.json(
        { ok: false, error: "Check-in log not found." },
        { status: 404 }
      );
    }

    const supabase = getSupabaseAdminClient();
    if (supabase) {
      await supabase
        .from("checkin_logs")
        .update({
          status: result.log.status,
          completed_at: result.log.completed_at,
        })
        .eq("id", logId);

      if (result.resolution && rawAction === "done") {
        await supabase
          .from("resolutions")
          .update({
            current_streak: result.resolution.current_streak,
            longest_streak: result.resolution.longest_streak,
          })
          .eq("id", result.resolution.id);
      }
    }

    const badge =
      rawAction === "done"
        ? `✅ Marked Done · Streak: ${result.resolution?.current_streak ?? 1} days`
        : rawAction === "shift"
          ? "⏳ Shifted to Tomorrow · Streak grace preserved"
          : "↷ Skipped for today";

    const originalText = cb.message?.text || "AcaFlow Check-in";
    const editedText = `${originalText}\n\n— ${badge}`;

    if (cb.message?.chat.id && cb.message?.message_id) {
      await editTelegramMessageText({
        chatId: cb.message.chat.id,
        messageId: cb.message.message_id,
        text: editedText,
      });
    }

    await answerTelegramCallbackQuery({
      callbackQueryId: cb.id,
      text: badge,
    });

    return NextResponse.json({
      ok: true,
      handled: `callback_${rawAction}`,
      logId,
      status: result.log.status,
      currentStreak: result.resolution?.current_streak ?? null,
      editedMessageText: editedText,
    });
  }

  return NextResponse.json({ ok: true, handled: "ignored" });
}
