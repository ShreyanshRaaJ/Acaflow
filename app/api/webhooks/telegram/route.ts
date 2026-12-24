import { NextRequest, NextResponse } from "next/server";
import {
  consumeTelegramLinkToken,
  updateCheckinAndStreakInServerStore,
} from "@/lib/server-store";
import { verifyStatelessTelegramToken } from "@/lib/telegram-token";
import {
  answerTelegramCallbackQuery,
  editTelegramMessageText,
  sendTelegramTextMessage,
} from "@/lib/messaging";
import { getSupabaseAdminClient } from "@/lib/supabase";
import { getAppUrl } from "@/lib/app-url";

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

const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export async function POST(req: NextRequest) {
  try {
    const expectedSecret = process.env.TELEGRAM_WEBHOOK_SECRET?.trim();
    const providedSecret = req.headers
      .get("x-telegram-bot-api-secret-token")
      ?.trim();

    if (expectedSecret && providedSecret !== expectedSecret) {
      console.error(
        "[telegram-webhook] Rejected request: x-telegram-bot-api-secret-token mismatch."
      );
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

    const appUrl = getAppUrl();
    const remindersUrl = `${appUrl}/reminders`;

    // 1. Handle incoming text messages (`/start`, `/start <TOKEN>`, `/help`, or general messages)
    if (update.message) {
      const chatId = String(update.message.chat.id);
      const text = (update.message.text || "").trim();
      const firstName = update.message.from?.first_name || "there";
      const username =
        update.message.from?.username ?? update.message.chat.username;

      if (text.startsWith("/start")) {
        const parts = text.split(/\s+/);
        const token = parts[1];

        // `/start` without pairing token -> ALWAYS send a clear welcome reply
        if (!token) {
          const supabase = getSupabaseAdminClient();
          let alreadyLinked = false;
          if (supabase) {
            const { data: existingUser, error: lookupErr } = await supabase
              .from("users")
              .select("id, full_name")
              .eq("telegram_chat_id", chatId)
              .maybeSingle();
            if (lookupErr) {
              console.error(
                "[telegram-webhook] Supabase chat_id lookup error:",
                lookupErr
              );
            } else if (existingUser) {
              alreadyLinked = true;
            }
          }

          const welcomeText = alreadyLinked
            ? `Hey ${firstName}! 👋 Your AcaFlow account is already linked to this Telegram chat.\n\nYou'll receive morning briefs & night check-ins in IST automatically (with Exam Focus Mode whenever exams approach).`
            : `Hey ${firstName}! 👋 Welcome to AcaFlow.\n\nTo link your account for exam-aware daily reminders & 1-tap streak check-ins:\n1. Open ${remindersUrl}\n2. Tap "Generate Telegram Deep-Link"\n3. Tap the link to press Start here.`;

          const reply = await sendTelegramTextMessage({
            chatId,
            text: welcomeText,
            inlineKeyboard: [
              [{ text: "Open AcaFlow Reminders Studio", url: remindersUrl }],
            ],
          });

          return NextResponse.json({
            ok: reply.ok,
            handled: "start_without_token",
            replyStatus: reply.status,
            replyError: reply.error ?? null,
          });
        }

        // `/start <TOKEN>` -> verify stateless HMAC token first, then local memory fallback
        let resolvedUserId: string | null = null;
        let rejectReason = "Invalid or expired pairing token.";

        const stateless = verifyStatelessTelegramToken(token);
        if (stateless.ok && stateless.userId) {
          resolvedUserId = stateless.userId;
        } else {
          const memoryPaired = consumeTelegramLinkToken(
            token,
            chatId,
            username
          );
          if (memoryPaired.ok && memoryPaired.user) {
            resolvedUserId = memoryPaired.user.id;
          } else {
            rejectReason =
              stateless.reason || memoryPaired.reason || rejectReason;
          }
        }

        if (!resolvedUserId) {
          const reply = await sendTelegramTextMessage({
            chatId,
            text: `⚠️ Could not link your account: ${rejectReason}\n\nPlease generate a fresh 10-minute deep-link at ${remindersUrl}`,
            inlineKeyboard: [
              [{ text: "Generate Fresh Pairing Link", url: remindersUrl }],
            ],
          });

          // Return HTTP 200 to Telegram so it doesn't infinitely retry a stale `/start` update
          return NextResponse.json({
            ok: true,
            handled: "start_token_rejected",
            reason: rejectReason,
            replyStatus: reply.status,
            replyError: reply.error ?? null,
          });
        }

        // Persist telegram_chat_id in Supabase when configured and userId is a valid UUID
        const supabase = getSupabaseAdminClient();
        let dbLinked = false;
        let dbWarning: string | null = null;

        if (supabase && UUID_REGEX.test(resolvedUserId)) {
          const { error: updateErr } = await supabase
            .from("users")
            .update({ telegram_chat_id: chatId })
            .eq("id", resolvedUserId);

          if (updateErr) {
            console.error(
              "[telegram-webhook] Supabase users update error:",
              updateErr
            );
            dbWarning = updateErr.message;
          } else {
            dbLinked = true;
          }
        }

        const linkedMsg = dbWarning
          ? `⚠️ We received your pairing token, but hit a database sync issue (${dbWarning}). Please sign in at ${remindersUrl} and retry once.`
          : `✅ Linked! Hey ${firstName}, your AcaFlow account is now connected to Telegram.\n\nYou'll get IST morning briefs & night check-ins with ✅ Done / ⏳ Shift buttons — and automatic Exam Focus Mode whenever exams are within 5 days.`;

        const reply = await sendTelegramTextMessage({
          chatId,
          text: linkedMsg,
          inlineKeyboard: [
            [{ text: "Open AcaFlow Dashboard", url: `${appUrl}/dashboard` }],
          ],
        });

        return NextResponse.json({
          ok: reply.ok,
          handled: "telegram_linked",
          userId: resolvedUserId,
          telegramChatId: chatId,
          dbLinked,
          dbWarning,
          replyStatus: reply.status,
          replyError: reply.error ?? null,
        });
      }

      // Handle any non-/start message (e.g. "hi", "/help", "/status") with a clear reply
      const helpText = `👋 Hey ${firstName}! AcaFlow Bot is live.\n\n• Manage IST reminder times & tone: ${remindersUrl}\n• View exams & streaks: ${appUrl}/dashboard\n\nSend /start with your pairing link anytime to reconnect this chat.`;
      const reply = await sendTelegramTextMessage({
        chatId,
        text: helpText,
        inlineKeyboard: [
          [{ text: "Open AcaFlow", url: `${appUrl}/dashboard` }],
        ],
      });

      return NextResponse.json({
        ok: reply.ok,
        handled: "message_replied",
        replyStatus: reply.status,
        replyError: reply.error ?? null,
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
        await answerTelegramCallbackQuery({
          callbackQueryId: cb.id,
          text: "Unsupported action.",
        });
        return NextResponse.json(
          { ok: false, error: "Unsupported callback_data format." },
          { status: 400 }
        );
      }

      const statusMap = {
        done: "done",
        shift: "shifted",
        skip: "skipped",
      } as const;

      const nextStatus = statusMap[rawAction];
      const completedAt =
        rawAction === "done" ? new Date().toISOString() : null;

      let updatedStreak: number | null = null;
      const supabase = getSupabaseAdminClient();

      if (supabase && UUID_REGEX.test(logId)) {
        const { data: existingLog, error: fetchErr } = await supabase
          .from("checkin_logs")
          .select("id, resolution_id, status")
          .eq("id", logId)
          .maybeSingle();

        if (fetchErr) {
          console.error(
            "[telegram-webhook] Supabase checkin_logs lookup error:",
            fetchErr
          );
        }

        if (existingLog) {
          const { error: logUpdateErr } = await supabase
            .from("checkin_logs")
            .update({ status: nextStatus, completed_at: completedAt })
            .eq("id", logId);

          if (logUpdateErr) {
            console.error(
              "[telegram-webhook] Supabase checkin_logs update error:",
              logUpdateErr
            );
          }

          if (rawAction === "done" && existingLog.status !== "done") {
            const { data: resRow } = await supabase
              .from("resolutions")
              .select("id, current_streak, longest_streak")
              .eq("id", existingLog.resolution_id)
              .maybeSingle();

            if (resRow) {
              const nextCurrent = (resRow.current_streak ?? 0) + 1;
              const nextLongest = Math.max(
                resRow.longest_streak ?? 0,
                nextCurrent
              );
              const { error: resErr } = await supabase
                .from("resolutions")
                .update({
                  current_streak: nextCurrent,
                  longest_streak: nextLongest,
                })
                .eq("id", resRow.id);
              if (resErr) {
                console.error(
                  "[telegram-webhook] Supabase resolutions update error:",
                  resErr
                );
              } else {
                updatedStreak = nextCurrent;
              }
            }
          }
        }
      } else {
        const result = updateCheckinAndStreakInServerStore(logId, rawAction);
        if (result.ok) {
          updatedStreak = result.resolution?.current_streak ?? null;
        }
      }

      const badge =
        rawAction === "done"
          ? `✅ Marked Done${updatedStreak !== null ? ` · Streak: ${updatedStreak} days` : ""}`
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
        status: nextStatus,
        currentStreak: updatedStreak,
        editedMessageText: editedText,
      });
    }

    return NextResponse.json({ ok: true, handled: "ignored" });
  } catch (err) {
    console.error("[telegram-webhook] Unhandled error:", err);
    return NextResponse.json(
      {
        ok: false,
        error:
          err instanceof Error ? err.message : "Unhandled Telegram webhook error",
      },
      { status: 500 }
    );
  }
}
