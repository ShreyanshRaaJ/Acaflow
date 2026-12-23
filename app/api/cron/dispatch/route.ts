import { NextRequest, NextResponse } from "next/server";
import {
  buildDailyResolutionPlans,
  buildNotificationSlotKey,
  evaluateExamStress,
  isWithinIstWindow,
  renderReminderMessage,
} from "@/lib/exam-engine";
import {
  sendResendEmailDigest,
  sendTelegramReminder,
  sendWhatsAppReminder,
} from "@/lib/messaging";
import {
  getServerStore,
  recordNotificationIdempotent,
} from "@/lib/server-store";
import { getIstTimeParts, generateId } from "@/lib/utils";
import { getCronDispatchUrl } from "@/lib/app-url";
import type { NotificationLog } from "@/types/acaflow";

export async function POST(req: NextRequest) {
  const expectedCronSecret = process.env.CRON_SECRET;
  const authHeader = req.headers.get("authorization") || "";

  if (expectedCronSecret) {
    if (authHeader !== `Bearer ${expectedCronSecret}`) {
      return NextResponse.json(
        { ok: false, error: "Unauthorized cron dispatch request." },
        { status: 401 }
      );
    }
  } else if (
    authHeader &&
    !authHeader.startsWith("Bearer ")
  ) {
    return NextResponse.json(
      { ok: false, error: "Malformed Authorization header." },
      { status: 401 }
    );
  }

  const body = (await req.json().catch(() => ({}))) as {
    forceNowIso?: string;
    forceSlot?: "morning" | "checkin";
    dryRun?: boolean;
  };

  const now = body.forceNowIso ? new Date(body.forceNowIso) : new Date();
  const ist = getIstTimeParts(now);
  const store = getServerStore();

  const dispatched: Array<{
    userId: string;
    slotKey: string;
    channel: string;
    status: string;
    mode: string;
    preview: string;
  }> = [];

  for (const user of store.users.values()) {
    const matchedSlots: Array<"morning" | "checkin"> = [];
    if (body.forceSlot) {
      matchedSlots.push(body.forceSlot);
    } else {
      if (isWithinIstWindow(user.morning_time, now, 15)) {
        matchedSlots.push("morning");
      }
      if (isWithinIstWindow(user.checkin_time, now, 15)) {
        matchedSlots.push("checkin");
      }
    }

    if (matchedSlots.length === 0) continue;

    const snapshot = evaluateExamStress(store.events, ist.dateKey);
    const userResolutions = store.resolutions.filter(
      (r) => r.user_id === user.id && r.is_active
    );
    const plans = buildDailyResolutionPlans(userResolutions, snapshot);

    for (const slotType of matchedSlots) {
      const slotKey = buildNotificationSlotKey(ist.dateKey, slotType);
      const compositeKey = `${user.id}::${slotKey}`;

      // Zero duplicate sends guard before calling external messaging providers
      if (store.notificationSlotIndex.has(compositeKey)) {
        dispatched.push({
          userId: user.id,
          slotKey,
          channel: user.reminder_channel,
          status: "skipped_duplicate",
          mode: snapshot.mode,
          preview: "Duplicate slot suppressed via UNIQUE(user_id, slot_key).",
        });
        continue;
      }

      const messageText = renderReminderMessage({
        userName: user.full_name,
        plans,
        snapshot,
        tone: user.tone_preset,
        slotType,
        customTemplate: user.custom_template,
      });

      const primaryLogId = generateId("chk");
      let sendStatus: NotificationLog["status"] = "simulated";
      let externalId: string | null = null;

      if (!body.dryRun) {
        if (user.reminder_channel === "whatsapp" && user.whatsapp_phone) {
          const res = await sendWhatsAppReminder({
            toPhone: user.whatsapp_phone,
            text: messageText,
          });
          sendStatus = res.status;
          externalId = res.externalMessageId;
        } else if (user.reminder_channel === "email") {
          const res = await sendResendEmailDigest({
            toEmail: user.email,
            subject: `AcaFlow · ${slotType === "morning" ? "Morning Brief" : "Night Check-in"}`,
            text: messageText,
          });
          sendStatus = res.status;
          externalId = res.externalMessageId;
        } else {
          const res = await sendTelegramReminder({
            chatId: user.telegram_chat_id || "demo_chat_1027",
            text: messageText,
            logId: primaryLogId,
          });
          sendStatus = res.status;
          externalId = res.externalMessageId;
        }
      }

      const logRecord: NotificationLog = {
        id: generateId("ntf"),
        user_id: user.id,
        channel: user.reminder_channel,
        slot_key: slotKey,
        external_message_id: externalId,
        status: sendStatus,
        preview_text: messageText,
        sent_at: now.toISOString(),
      };

      const recorded = recordNotificationIdempotent(
        logRecord,
        store.notificationSlotIndex,
        store.notificationLogs
      );

      dispatched.push({
        userId: user.id,
        slotKey,
        channel: user.reminder_channel,
        status: recorded.log.status,
        mode: snapshot.mode,
        preview: messageText,
      });
    }
  }

  return NextResponse.json({
    ok: true,
    endpoint: getCronDispatchUrl(),
    istDate: ist.dateKey,
    istTime: ist.formattedTime,
    timezone: "Asia/Kolkata",
    processedCount: dispatched.length,
    dispatched,
  });
}
