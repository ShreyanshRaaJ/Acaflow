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
import { getSupabaseAdminClient } from "@/lib/supabase";
import { getIstTimeParts, generateId } from "@/lib/utils";
import { getCronDispatchUrl } from "@/lib/app-url";
import type {
  AcademicEvent,
  NotificationLog,
  ReminderChannel,
  Resolution,
  TonePreset,
} from "@/types/acaflow";

interface DispatchedItem {
  userId: string;
  slotKey: string;
  channel: string;
  status: string;
  mode: string;
  preview: string;
  error?: string;
}

interface SupabaseUserRow {
  id: string;
  email: string;
  full_name: string | null;
  telegram_chat_id: string | null;
  whatsapp_phone: string | null;
  reminder_channel: ReminderChannel | null;
  morning_time: string | null;
  checkin_time: string | null;
  tone_preset: TonePreset | null;
}

function normalizeTimeHHMM(raw: string | null | undefined, fallback: string): string {
  if (!raw) return fallback;
  // PostgreSQL TIME column returns "HH:MM:SS" -> normalize to "HH:MM"
  const m = /^(\d{2}:\d{2})/.exec(raw.trim());
  return m?.[1] ?? fallback;
}

export async function POST(req: NextRequest) {
  try {
    const expectedCronSecret = process.env.CRON_SECRET?.trim();
    const authHeader = (req.headers.get("authorization") || "").trim();

    if (expectedCronSecret) {
      if (authHeader !== `Bearer ${expectedCronSecret}`) {
        console.error("[cron/dispatch] Unauthorized request (secret mismatch).");
        return NextResponse.json(
          { ok: false, error: "Unauthorized cron dispatch request." },
          { status: 401 }
        );
      }
    } else if (authHeader && !authHeader.startsWith("Bearer ")) {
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
    if (Number.isNaN(now.getTime())) {
      return NextResponse.json(
        { ok: false, error: "Invalid forceNowIso timestamp." },
        { status: 400 }
      );
    }

    const ist = getIstTimeParts(now);
    const dispatched: DispatchedItem[] = [];
    const supabase = getSupabaseAdminClient();

    // -------------------------------------------------------------------------
    // PRODUCTION PATH: Supabase PostgreSQL
    // -------------------------------------------------------------------------
    if (supabase) {
      const { data: users, error: usersErr } = await supabase
        .from("users")
        .select(
          "id, email, full_name, telegram_chat_id, whatsapp_phone, reminder_channel, morning_time, checkin_time, tone_preset"
        );

      if (usersErr) {
        console.error("[cron/dispatch] Supabase users query failed:", usersErr);
        return NextResponse.json(
          {
            ok: false,
            source: "supabase",
            error: `Database query failed: ${usersErr.message}`,
          },
          { status: 500 }
        );
      }

      const typedUsers = (users ?? []) as SupabaseUserRow[];
      let matchedUsersCount = 0;

      for (const user of typedUsers) {
        const morningHHMM = normalizeTimeHHMM(user.morning_time, "07:30");
        const checkinHHMM = normalizeTimeHHMM(user.checkin_time, "21:30");

        const matchedSlots: Array<"morning" | "checkin"> = [];
        if (body.forceSlot) {
          matchedSlots.push(body.forceSlot);
        } else {
          if (isWithinIstWindow(morningHHMM, now, 15)) {
            matchedSlots.push("morning");
          }
          if (isWithinIstWindow(checkinHHMM, now, 15)) {
            matchedSlots.push("checkin");
          }
        }

        if (matchedSlots.length === 0) continue;
        matchedUsersCount += 1;

        const channel: ReminderChannel = user.reminder_channel ?? "telegram";

        // Skip users without a destination configured for their chosen channel
        if (channel === "telegram" && !user.telegram_chat_id) {
          continue;
        }
        if (channel === "whatsapp" && !user.whatsapp_phone) {
          continue;
        }

        // Load user's academic events & active resolutions
        const { data: calendars } = await supabase
          .from("academic_calendars")
          .select("id")
          .eq("owner_id", user.id);

        const calendarIds = (calendars ?? []).map((c: { id: string }) => c.id);
        let events: AcademicEvent[] = [];
        if (calendarIds.length > 0) {
          const { data: evtRows, error: evtErr } = await supabase
            .from("academic_events")
            .select("*")
            .in("calendar_id", calendarIds);
          if (evtErr) {
            console.error(
              `[cron/dispatch] Events query error for user ${user.id}:`,
              evtErr
            );
          } else {
            events = (evtRows ?? []) as AcademicEvent[];
          }
        }

        const { data: resRows, error: resErr } = await supabase
          .from("resolutions")
          .select("*")
          .eq("user_id", user.id)
          .eq("is_active", true);

        if (resErr) {
          console.error(
            `[cron/dispatch] Resolutions query error for user ${user.id}:`,
            resErr
          );
        }

        const userResolutions = (resRows ?? []) as Resolution[];
        const snapshot = evaluateExamStress(events, ist.dateKey);
        const plans = buildDailyResolutionPlans(userResolutions, snapshot);

        for (const slotType of matchedSlots) {
          const slotKey = buildNotificationSlotKey(ist.dateKey, slotType);

          // Idempotency check against notification_logs UNIQUE(user_id, slot_key)
          const { data: existingNotif } = await supabase
            .from("notification_logs")
            .select("id")
            .eq("user_id", user.id)
            .eq("slot_key", slotKey)
            .maybeSingle();

          if (existingNotif) {
            dispatched.push({
              userId: user.id,
              slotKey,
              channel,
              status: "skipped_duplicate",
              mode: snapshot.mode,
              preview: "Duplicate slot suppressed via UNIQUE(user_id, slot_key).",
            });
            continue;
          }

          const messageText = renderReminderMessage({
            userName: user.full_name || "Student",
            plans,
            snapshot,
            tone: user.tone_preset || "chill_dost",
            slotType,
          });

          // Upsert today's primary checkin_log so Telegram inline buttons bind to a real UUID
          let primaryLogId = generateId("chk");
          const primaryPlan = plans[0];
          if (primaryPlan && !body.dryRun) {
            const { data: upsertedLog, error: logErr } = await supabase
              .from("checkin_logs")
              .upsert(
                {
                  resolution_id: primaryPlan.resolution.id,
                  user_id: user.id,
                  log_date: ist.dateKey,
                  applied_mode: snapshot.mode,
                  target_mins: primaryPlan.targetMins,
                  status: "pending",
                },
                { onConflict: "resolution_id,log_date" }
              )
              .select("id")
              .maybeSingle();

            if (logErr) {
              console.error(
                `[cron/dispatch] checkin_logs upsert error for user ${user.id}:`,
                logErr
              );
            } else if (upsertedLog?.id) {
              primaryLogId = upsertedLog.id;
            }
          }

          let sendStatus: NotificationLog["status"] = "simulated";
          let externalId: string | null = null;
          let sendError: string | undefined;

          if (!body.dryRun) {
            if (channel === "whatsapp" && user.whatsapp_phone) {
              const res = await sendWhatsAppReminder({
                toPhone: user.whatsapp_phone,
                text: messageText,
              });
              sendStatus = res.status;
              externalId = res.externalMessageId || null;
              sendError = res.error;
            } else if (channel === "email") {
              const res = await sendResendEmailDigest({
                toEmail: user.email,
                subject: `AcaFlow · ${slotType === "morning" ? "Morning Brief" : "Night Check-in"}`,
                text: messageText,
              });
              sendStatus = res.status;
              externalId = res.externalMessageId || null;
              sendError = res.error;
            } else if (user.telegram_chat_id) {
              const res = await sendTelegramReminder({
                chatId: user.telegram_chat_id,
                text: messageText,
                logId: primaryLogId,
              });
              sendStatus = res.status;
              externalId = res.externalMessageId || null;
              sendError = res.error;
            }

            // Record notification log in Supabase (UNIQUE(user_id, slot_key))
            const { error: insertNotifErr } = await supabase
              .from("notification_logs")
              .insert({
                user_id: user.id,
                channel,
                slot_key: slotKey,
                external_message_id: externalId,
                status: sendStatus,
                sent_at: now.toISOString(),
              });

            if (insertNotifErr && insertNotifErr.code !== "23505") {
              console.error(
                `[cron/dispatch] notification_logs insert error:`,
                insertNotifErr
              );
            }
          }

          dispatched.push({
            userId: user.id,
            slotKey,
            channel,
            status: sendStatus,
            mode: snapshot.mode,
            preview: messageText,
            ...(sendError ? { error: sendError } : {}),
          });
        }
      }

      const sentCount = dispatched.filter((d) => d.status === "sent").length;
      const skippedCount = dispatched.filter(
        (d) => d.status === "skipped_duplicate"
      ).length;
      const failedCount = dispatched.filter((d) => d.status === "failed").length;

      return NextResponse.json({
        ok: true,
        source: "supabase",
        endpoint: getCronDispatchUrl(),
        istDate: ist.dateKey,
        istTime: ist.formattedTime,
        timezone: "Asia/Kolkata",
        totalUsersChecked: typedUsers.length,
        matchedUsers: matchedUsersCount,
        processedCount: dispatched.length,
        sentCount,
        skippedCount,
        failedCount,
        dispatched,
      });
    }

    // -------------------------------------------------------------------------
    // LOCAL DEMO FALLBACK PATH (when Supabase service role key is unset)
    // -------------------------------------------------------------------------
    const store = getServerStore();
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
          } else if (user.telegram_chat_id) {
            const res = await sendTelegramReminder({
              chatId: user.telegram_chat_id,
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
      source: "demo_store",
      endpoint: getCronDispatchUrl(),
      istDate: ist.dateKey,
      istTime: ist.formattedTime,
      timezone: "Asia/Kolkata",
      processedCount: dispatched.length,
      dispatched,
    });
  } catch (err) {
    console.error("[cron/dispatch] Unhandled exception:", err);
    return NextResponse.json(
      {
        ok: false,
        error:
          err instanceof Error ? err.message : "Unhandled cron dispatch error",
      },
      { status: 500 }
    );
  }
}
