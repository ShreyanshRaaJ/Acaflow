"use client";

import React, { useEffect, useMemo, useState } from "react";
import { motion } from "framer-motion";
import {
  BellRing,
  Check,
  CheckCircle2,
  Clock,
  ExternalLink,
  Flame,
  Link2,
  Mail,
  MessageCircle,
  Send,
  Smartphone,
  Sparkles,
} from "lucide-react";
import { useAcaFlow } from "@/lib/demo-store";
import { renderReminderMessage } from "@/lib/exam-engine";
import type { TonePreset } from "@/types/acaflow";
import { EditorialButton } from "@/components/ui/Primitives";
import { cn, generateId } from "@/lib/utils";
import { getCronDispatchUrl, getTelegramWebhookUrl } from "@/lib/app-url";

const TEMPLATE_CHIPS = [
  "{{name}}",
  "{{resolution}}",
  "{{exam_days_left}}",
  "{{mode}}",
];

const TONE_OPTIONS: Array<{
  id: TonePreset;
  label: string;
  desc: string;
}> = [
  {
    id: "strict_mentor",
    label: "Strict Mentor",
    desc: "Direct, no-excuses senior mentor accountability.",
  },
  {
    id: "chill_dost",
    label: "Chill Dost",
    desc: "Warm Hinglish hostel-friend vibe that protects burnout.",
  },
  {
    id: "minimalist",
    label: "Minimalist",
    desc: "Ultra-compact monospace metrics, zero fluff.",
  },
];

interface MockMessage {
  id: string;
  sender: "bot" | "user";
  text: string;
  time: string;
  actionStatus?: "done" | "shifted" | "skipped";
  logId?: string;
}

export default function RemindersStudioPage() {
  const {
    state,
    stressSnapshot,
    dailyPlans,
    updateUserProfile,
    recordCheckin,
    appendNotificationLog,
  } = useAcaFlow();

  const [pairingLink, setPairingLink] = useState<string | null>(null);
  const [pairingToken, setPairingToken] = useState<string | null>(null);
  const [countdownSec, setCountdownSec] = useState<number>(0);
  const [generatingLink, setGeneratingLink] = useState(false);

  const [phoneChannel, setPhoneChannel] = useState<"telegram" | "whatsapp">(
    "telegram"
  );
  const [slotPreview, setSlotPreview] = useState<"morning" | "checkin">(
    "checkin"
  );

  const liveFormattedMessage = useMemo(
    () =>
      renderReminderMessage({
        userName: state.user.full_name,
        plans: dailyPlans,
        snapshot: stressSnapshot,
        tone: state.user.tone_preset,
        slotType: slotPreview,
        customTemplate: state.user.custom_template,
      }),
    [
      state.user.full_name,
      dailyPlans,
      stressSnapshot,
      state.user.tone_preset,
      slotPreview,
      state.user.custom_template,
    ]
  );

  const [mockMessages, setMockMessages] = useState<MockMessage[]>([]);

  // Initialize phone preview message when liveFormattedMessage changes (if empty)
  useEffect(() => {
    setMockMessages((prev) => {
      if (prev.length > 0) return prev;
      return [
        {
          id: "msg_seed_1",
          sender: "bot",
          text: liveFormattedMessage,
          time: `${state.user.checkin_time} IST`,
          logId: "chk_live_preview",
        },
      ];
    });
  }, [liveFormattedMessage, state.user.checkin_time]);

  // 10-minute deep-link expiry countdown
  useEffect(() => {
    if (countdownSec <= 0) return;
    const t = setInterval(() => {
      setCountdownSec((s) => (s > 0 ? s - 1 : 0));
    }, 1000);
    return () => clearInterval(t);
  }, [countdownSec]);

  const handleGenerateTelegramDeepLink = async () => {
    setGeneratingLink(true);
    try {
      const res = await fetch("/api/telegram/link-token", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ userId: state.user.id }),
      });
      const data = (await res.json()) as {
        ok?: boolean;
        deepLink?: string;
        token?: string;
        expiresInSeconds?: number;
      };
      if (data.ok && data.deepLink && data.token) {
        setPairingLink(data.deepLink);
        setPairingToken(data.token);
        setCountdownSec(data.expiresInSeconds ?? 600);
      }
    } finally {
      setGeneratingLink(false);
    }
  };

  const handleSimulateTelegramStart = async () => {
    if (!pairingToken) return;
    const res = await fetch("/api/webhooks/telegram", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        message: {
          message_id: 771,
          text: `/start ${pairingToken}`,
          chat: { id: 98104200, username: "aarav_btech" },
          from: { id: 98104200, username: "aarav_btech", first_name: "Aarav" },
        },
      }),
    });
    const data = (await res.json()) as { ok?: boolean; telegramChatId?: string };
    if (data.ok) {
      updateUserProfile({
        telegram_chat_id: data.telegramChatId || "98104200",
        telegram_username: "aarav_btech",
      });
      appendNotificationLog({
        user_id: state.user.id,
        channel: "telegram",
        slot_key: `${state.referenceDate}:pair`,
        external_message_id: "tg_start_verified",
        status: "sent",
        preview_text:
          "Telegram bot paired via 10-minute deep-link token (chat #98104200).",
        sent_at: new Date().toISOString(),
      });
    }
  };

  const handleSendTestPing = async () => {
    const logId = generateId("chk_ping");
    const newMsg: MockMessage = {
      id: generateId("msg"),
      sender: "bot",
      text: liveFormattedMessage,
      time: `${slotPreview === "morning" ? state.user.morning_time : state.user.checkin_time} IST`,
      logId,
    };
    setMockMessages((prev) => [...prev.slice(-3), newMsg]);

    // Also exercise `/api/cron/dispatch` dry/simulated dispatch & append delivery log
    await fetch("/api/cron/dispatch", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ forceSlot: slotPreview }),
    }).catch(() => {});

    appendNotificationLog({
      user_id: state.user.id,
      channel: phoneChannel,
      slot_key: `${state.referenceDate}:${slotPreview}:${Date.now().toString().slice(-4)}`,
      external_message_id: `${phoneChannel}_test_${Date.now().toString().slice(-5)}`,
      status: "simulated",
      preview_text: liveFormattedMessage.slice(0, 140),
      sent_at: new Date().toISOString(),
    });
  };

  const handlePhoneButtonAction = async (
    msgId: string,
    logId: string,
    action: "done" | "shift" | "skip"
  ) => {
    const primaryRes = state.resolutions[0];
    if (!primaryRes) return;

    const statusMap = {
      done: "done" as const,
      shift: "shifted" as const,
      skip: "skipped" as const,
    };

    const { newStreak } = recordCheckin(primaryRes.id, statusMap[action]);

    // Call real webhook endpoint so Telegram inline edit flow is end-to-end verified
    await fetch("/api/webhooks/telegram", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        callback_query: {
          id: `cb_${Date.now()}`,
          data: `${action}:${logId}`,
          from: { id: 98104200, username: "aarav_btech" },
          message: {
            message_id: 901,
            chat: { id: 98104200 },
            text: liveFormattedMessage,
          },
        },
      }),
    }).catch(() => {});

    const statusBadge =
      action === "done"
        ? `✅ Marked Done · ${primaryRes.title.split(" ")[0]} streak → ${newStreak}d 🔥`
        : action === "shift"
          ? "⏳ Shifted to Tomorrow · Exam grace preserved"
          : "↷ Skipped for today";

    setMockMessages((prev) =>
      prev.map((m) =>
        m.id === msgId
          ? {
              ...m,
              actionStatus: statusMap[action],
              text: `${m.text}\n\n— ${statusBadge}`,
            }
          : m
      )
    );
  };

  const insertVariableChip = (chip: string) => {
    const current = state.user.custom_template || "";
    const next = current ? `${current} ${chip}` : `Hey ${chip}, `;
    updateUserProfile({ custom_template: next });
  };

  const primaryStreak = state.resolutions[0]?.current_streak ?? 0;

  return (
    <div className="mx-auto max-w-[1380px] px-4 py-8 sm:px-6 lg:px-8">
      {/* Header */}
      <div className="flex flex-col justify-between gap-5 border-b border-hairline pb-6 lg:flex-row lg:items-end">
        <div>
          <div className="font-mono text-[11px] uppercase tracking-widest text-muted">
            2-Way Phone Reminders Studio · Asia/Kolkata (IST)
          </div>
          <h1 className="mt-2 font-serif text-4xl text-foreground sm:text-5xl">
            Accountability on your lock screen.
          </h1>
          <p className="mt-2 text-xs text-muted">
            Zero-phone-number Telegram deep-link pairing, Phase-2 WhatsApp Cloud
            API &amp; Resend Email digest adapters, and idempotent cron delivery.
          </p>
        </div>

        <div className="flex items-center gap-3 font-mono text-xs">
          <span className="inline-flex items-center gap-1.5 rounded-sm border border-hairline bg-surface px-3 py-1.5">
            <Flame className="h-3.5 w-3.5 text-[#E85D2A]" />
            Primary Streak: <strong>{primaryStreak}d</strong>
          </span>
        </div>
      </div>

      {/* Main Studio Grid */}
      <div className="mt-7 grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Left Configuration Column (7 cols) */}
        <div className="space-y-6 lg:col-span-7">
          {/* Card 1: One-Tap Telegram Deep-Link Pairing */}
          <div className="rounded-md border border-hairline bg-surface p-5">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <div className="flex items-center gap-2 font-mono text-[10px] uppercase tracking-widest text-[#E85D2A]">
                  <Send className="h-3.5 w-3.5" />
                  PRIMARY CHANNEL · 2-WAY TELEGRAM BOT
                </div>
                <h2 className="mt-1 font-serif text-2xl text-foreground">
                  One-Tap Deep-Link Pairing
                </h2>
                <p className="mt-1 text-xs text-muted">
                  Generates a cryptographically secure 10-minute token. Tap to
                  open Telegram — never type your mobile number.
                </p>
              </div>

              {state.user.telegram_chat_id ? (
                <span className="inline-flex items-center gap-1.5 rounded-sm border border-[#2F6F5E]/40 bg-[#2F6F5E]/12 px-2.5 py-1 font-mono text-[11px] text-[#2F6F5E] dark:text-[#5AB89F]">
                  <CheckCircle2 className="h-3.5 w-3.5" />
                  Paired (@{state.user.telegram_username || state.user.telegram_chat_id})
                </span>
              ) : (
                <span className="rounded-sm border border-hairline bg-background px-2.5 py-1 font-mono text-[11px] text-muted">
                  Not Paired Yet
                </span>
              )}
            </div>

            <div className="mt-4 flex flex-wrap items-center gap-2.5">
              <EditorialButton
                variant="primary"
                size="sm"
                disabled={generatingLink}
                onClick={() => void handleGenerateTelegramDeepLink()}
              >
                <Link2 className="h-3.5 w-3.5" />
                {pairingLink
                  ? "Regenerate 10-Min Deep Link"
                  : "Generate Telegram Deep-Link"}
              </EditorialButton>

              {pairingLink && !state.user.telegram_chat_id && (
                <EditorialButton
                  variant="sage"
                  size="sm"
                  onClick={() => void handleSimulateTelegramStart()}
                >
                  <Check className="h-3.5 w-3.5" />
                  Simulate Bot /start Pairing
                </EditorialButton>
              )}
            </div>

            {pairingLink && (
              <div className="mt-4 rounded-md border border-hairline bg-background p-3.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <a
                    href={pairingLink}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1.5 break-all font-mono text-xs text-[#E85D2A] underline underline-offset-4"
                  >
                    {pairingLink}
                    <ExternalLink className="h-3 w-3 shrink-0" />
                  </a>
                  <span className="font-mono text-[11px] text-muted">
                    Expires in {Math.floor(countdownSec / 60)}:
                    {String(countdownSec % 60).padStart(2, "0")}
                  </span>
                </div>
              </div>
            )}

            {/* Phase-2 Channels: WhatsApp Cloud API & Resend Email */}
            <div className="mt-5 grid grid-cols-1 gap-3 border-t border-hairline pt-4 sm:grid-cols-2">
              <div className="flex items-start justify-between gap-3 rounded-md border border-hairline bg-background p-3.5">
                <div>
                  <div className="flex items-center gap-1.5 text-xs font-medium text-foreground">
                    <MessageCircle className="h-3.5 w-3.5 text-[#2F6F5E] dark:text-[#5AB89F]" />
                    WhatsApp Cloud API
                  </div>
                  <p className="mt-1 text-[11px] text-muted">
                    Phase-2 adapter ready via <code>WHATSAPP_TOKEN</code>.
                  </p>
                </div>
                <input
                  type="checkbox"
                  checked={state.user.whatsapp_enabled}
                  onChange={(e) =>
                    updateUserProfile({ whatsapp_enabled: e.target.checked })
                  }
                  aria-label="Enable WhatsApp Cloud API channel"
                  className="mt-0.5 h-4 w-4 accent-[#E85D2A]"
                />
              </div>

              <div className="flex items-start justify-between gap-3 rounded-md border border-hairline bg-background p-3.5">
                <div>
                  <div className="flex items-center gap-1.5 text-xs font-medium text-foreground">
                    <Mail className="h-3.5 w-3.5 text-foreground" />
                    Sunday Email Digest
                  </div>
                  <p className="mt-1 text-[11px] text-muted">
                    Weekly exam radar via Resend (<code>RESEND_API_KEY</code>).
                  </p>
                </div>
                <input
                  type="checkbox"
                  checked={state.user.email_digest_enabled}
                  onChange={(e) =>
                    updateUserProfile({
                      email_digest_enabled: e.target.checked,
                    })
                  }
                  aria-label="Enable Sunday Email Digest"
                  className="mt-0.5 h-4 w-4 accent-[#E85D2A]"
                />
              </div>
            </div>
          </div>

          {/* Card 2: IST Schedule, Tone Presets & Template Variables */}
          <div className="rounded-md border border-hairline bg-surface p-5 space-y-5">
            <div className="flex items-center justify-between">
              <h2 className="font-serif text-2xl text-foreground">
                IST Schedule &amp; Voice Calibration
              </h2>
              <span className="font-mono text-[10px] uppercase tracking-wider text-muted">
                ±15m Cron Window · IST
              </span>
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label className="flex items-center gap-1.5 font-mono text-[11px] uppercase tracking-wider text-muted">
                  <Clock className="h-3 w-3" /> Morning Brief (IST)
                </label>
                <input
                  type="time"
                  value={state.user.morning_time}
                  onChange={(e) =>
                    updateUserProfile({ morning_time: e.target.value })
                  }
                  className="mt-1.5 w-full rounded-md border border-hairline bg-background px-3 py-2 font-mono text-sm text-foreground"
                />
              </div>
              <div>
                <label className="flex items-center gap-1.5 font-mono text-[11px] uppercase tracking-wider text-muted">
                  <BellRing className="h-3 w-3" /> Night Check-in (IST)
                </label>
                <input
                  type="time"
                  value={state.user.checkin_time}
                  onChange={(e) =>
                    updateUserProfile({ checkin_time: e.target.value })
                  }
                  className="mt-1.5 w-full rounded-md border border-hairline bg-background px-3 py-2 font-mono text-sm text-foreground"
                />
              </div>
            </div>

            {/* Tone Selector */}
            <div>
              <div className="font-mono text-[11px] uppercase tracking-wider text-muted">
                Tone Preset
              </div>
              <div className="mt-2 grid grid-cols-1 gap-2.5 sm:grid-cols-3">
                {TONE_OPTIONS.map((t) => {
                  const active = state.user.tone_preset === t.id;
                  return (
                    <button
                      key={t.id}
                      type="button"
                      onClick={() =>
                        updateUserProfile({
                          tone_preset: t.id,
                          custom_template: "",
                        })
                      }
                      className={cn(
                        "rounded-md border p-3 text-left transition-colors",
                        active
                          ? "border-[#E85D2A] bg-[#E85D2A]/10"
                          : "border-hairline bg-background hover:bg-surface-subtle"
                      )}
                    >
                      <div className="text-xs font-semibold text-foreground">
                        {t.label}
                      </div>
                      <div className="mt-1 text-[11px] leading-snug text-muted">
                        {t.desc}
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Template Variable Chips */}
            <div>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <label className="font-mono text-[11px] uppercase tracking-wider text-muted">
                  Custom Template Override (Optional)
                </label>
                {state.user.custom_template && (
                  <button
                    type="button"
                    onClick={() => updateUserProfile({ custom_template: "" })}
                    className="font-mono text-[10px] text-[#E85D2A] hover:underline"
                  >
                    Reset to Tone Preset
                  </button>
                )}
              </div>
              <div className="mt-2 flex flex-wrap gap-1.5">
                {TEMPLATE_CHIPS.map((chip) => (
                  <button
                    key={chip}
                    type="button"
                    onClick={() => insertVariableChip(chip)}
                    className="rounded border border-hairline bg-background px-2 py-1 font-mono text-[11px] text-foreground transition-colors hover:border-[#E85D2A] hover:text-[#E85D2A]"
                  >
                    + {chip}
                  </button>
                ))}
              </div>
              <textarea
                rows={3}
                value={state.user.custom_template}
                onChange={(e) =>
                  updateUserProfile({ custom_template: e.target.value })
                }
                placeholder="Click chips above to compose a custom reminder, or leave blank to use your selected Tone Preset..."
                className="mt-2 w-full rounded-md border border-hairline bg-background px-3 py-2 font-mono text-xs text-foreground focus:border-[#E85D2A] focus:outline-none"
              />
            </div>
          </div>

          {/* Card 3: Notification Delivery Log Viewer */}
          <div className="rounded-md border border-hairline bg-surface">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-hairline px-5 py-3.5">
              <span className="font-mono text-xs uppercase tracking-wider text-foreground">
                Delivery Log · Zero-Duplicate Idempotency
              </span>
              <span className="font-mono text-[10px] text-muted">
                UNIQUE(user_id, slot_key)
              </span>
            </div>
            <div className="flex flex-col gap-1 border-b border-hairline bg-surface-subtle/40 px-5 py-2.5 font-mono text-[10px] text-muted">
              <div className="truncate">
                Webhook: <span className="text-foreground">{getTelegramWebhookUrl()}</span>
              </div>
              <div className="truncate">
                Cron POST: <span className="text-foreground">{getCronDispatchUrl()}</span>
              </div>
            </div>
            <div className="divide-y divide-hairline">
              {state.notificationLogs.slice(0, 6).map((log) => (
                <div
                  key={log.id}
                  className="flex flex-col justify-between gap-2 px-5 py-3 sm:flex-row sm:items-center"
                >
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2 font-mono text-[11px]">
                      <span className="uppercase text-foreground">
                        {log.channel}
                      </span>
                      <span className="text-muted">·</span>
                      <span className="text-muted">{log.slot_key}</span>
                    </div>
                    {log.preview_text && (
                      <p className="mt-0.5 truncate text-xs text-muted">
                        {log.preview_text}
                      </p>
                    )}
                  </div>
                  <span
                    className={cn(
                      "shrink-0 rounded-sm border px-2 py-0.5 font-mono text-[10px] uppercase",
                      log.status === "sent"
                        ? "border-[#2F6F5E]/40 bg-[#2F6F5E]/10 text-[#2F6F5E] dark:text-[#5AB89F]"
                        : log.status === "simulated"
                          ? "border-[#E85D2A]/40 bg-[#E85D2A]/10 text-[#E85D2A]"
                          : "border-hairline text-muted"
                    )}
                  >
                    {log.status}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Right Column: Interactive Mobile Phone Mockup (5 cols) */}
        <div className="lg:col-span-5">
          <div className="sticky top-20 rounded-md border border-hairline bg-surface p-5">
            <div className="flex flex-wrap items-center justify-between gap-2 pb-4 border-b border-hairline">
              <div className="flex items-center gap-2">
                <Smartphone className="h-4 w-4 text-[#E85D2A]" />
                <span className="font-mono text-xs uppercase tracking-wider text-foreground">
                  Interactive Phone Mockup
                </span>
              </div>

              <div className="inline-flex rounded border border-hairline bg-background p-0.5 font-mono text-[10px]">
                <button
                  type="button"
                  onClick={() => setPhoneChannel("telegram")}
                  className={cn(
                    "rounded-[3px] px-2 py-1",
                    phoneChannel === "telegram"
                      ? "bg-foreground text-background"
                      : "text-muted"
                  )}
                >
                  Telegram
                </button>
                <button
                  type="button"
                  onClick={() => setPhoneChannel("whatsapp")}
                  className={cn(
                    "rounded-[3px] px-2 py-1",
                    phoneChannel === "whatsapp"
                      ? "bg-[#2F6F5E] text-white"
                      : "text-muted"
                  )}
                >
                  WhatsApp
                </button>
              </div>
            </div>

            {/* Slot & Trigger Controls */}
            <div className="mt-4 flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-1.5 font-mono text-[11px]">
                <button
                  type="button"
                  onClick={() => setSlotPreview("morning")}
                  className={cn(
                    "rounded border px-2 py-1",
                    slotPreview === "morning"
                      ? "border-[#E85D2A] text-[#E85D2A]"
                      : "border-hairline text-muted"
                  )}
                >
                  Morning ({state.user.morning_time})
                </button>
                <button
                  type="button"
                  onClick={() => setSlotPreview("checkin")}
                  className={cn(
                    "rounded border px-2 py-1",
                    slotPreview === "checkin"
                      ? "border-[#E85D2A] text-[#E85D2A]"
                      : "border-hairline text-muted"
                  )}
                >
                  Night ({state.user.checkin_time})
                </button>
              </div>

              <EditorialButton
                variant="primary"
                size="sm"
                onClick={() => void handleSendTestPing()}
              >
                <Sparkles className="h-3.5 w-3.5" />
                Send Test Ping
              </EditorialButton>
            </div>

            {/* Realistic Phone Bezel */}
            <div className="mx-auto mt-5 max-w-[360px] overflow-hidden rounded-[26px] border-2 border-hairline bg-[#0B0C0E] text-[#F5F4F0] shadow-xl">
              {/* Status Bar */}
              <div className="flex items-center justify-between border-b border-white/10 px-5 py-2.5 font-mono text-[10px] text-zinc-400">
                <span>
                  {slotPreview === "morning"
                    ? state.user.morning_time
                    : state.user.checkin_time}
                </span>
                <span className="h-3 w-16 rounded-full bg-zinc-900" />
                <span>5G · IST</span>
              </div>

              {/* Chat App Header */}
              <div
                className={cn(
                  "flex items-center justify-between border-b border-white/10 px-4 py-3",
                  phoneChannel === "whatsapp"
                    ? "bg-[#122620]"
                    : "bg-[#13171D]"
                )}
              >
                <div className="flex items-center gap-2.5">
                  <div className="flex h-8 w-8 items-center justify-center rounded-full bg-[#E85D2A] font-mono text-xs font-semibold text-white">
                    AF
                  </div>
                  <div>
                    <div className="text-xs font-semibold text-white">
                      AcaFlow Bot
                    </div>
                    <div className="font-mono text-[10px] text-emerald-400">
                      {phoneChannel === "telegram"
                        ? "bot · 2-way inline buttons"
                        : "WhatsApp Business · IST"}
                    </div>
                  </div>
                </div>
                <span className="rounded bg-white/10 px-1.5 py-0.5 font-mono text-[9px] uppercase text-zinc-300">
                  {stressSnapshot.mode === "maintenance"
                    ? "exam focus"
                    : "normal"}
                </span>
              </div>

              {/* Chat Thread */}
              <div className="min-h-[340px] max-h-[420px] space-y-3 overflow-y-auto p-3.5">
                {mockMessages.map((msg) => (
                  <motion.div
                    key={msg.id}
                    initial={{ opacity: 0, y: 8 }}
                    animate={{ opacity: 1, y: 0 }}
                    className="space-y-1.5"
                  >
                    <div className="rounded-xl rounded-tl-sm border border-white/10 bg-[#171A21] p-3 text-xs leading-relaxed text-zinc-100 whitespace-pre-wrap">
                      {msg.text}
                      <div className="mt-2 text-right font-mono text-[9px] text-zinc-400">
                        {msg.time}
                      </div>
                    </div>

                    {/* Interactive Telegram Inline Keyboard */}
                    {msg.logId && !msg.actionStatus && (
                      <div className="grid grid-cols-3 gap-1">
                        <button
                          type="button"
                          onClick={() =>
                            void handlePhoneButtonAction(
                              msg.id,
                              msg.logId!,
                              "done"
                            )
                          }
                          className="rounded-md border border-emerald-500/35 bg-emerald-500/15 py-2 text-[11px] font-medium text-emerald-300 transition-colors hover:bg-emerald-500/25"
                        >
                          ✅ Done
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            void handlePhoneButtonAction(
                              msg.id,
                              msg.logId!,
                              "shift"
                            )
                          }
                          className="rounded-md border border-amber-500/35 bg-amber-500/15 py-2 text-[11px] font-medium text-amber-200 transition-colors hover:bg-amber-500/25"
                        >
                          ⏳ Shift
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            void handlePhoneButtonAction(
                              msg.id,
                              msg.logId!,
                              "skip"
                            )
                          }
                          className="rounded-md border border-white/15 bg-white/5 py-2 text-[11px] font-medium text-zinc-300 transition-colors hover:bg-white/10"
                        >
                          Skip
                        </button>
                      </div>
                    )}
                  </motion.div>
                ))}
              </div>

              {/* Phone Footer */}
              <div className="border-t border-white/10 bg-[#111215] px-4 py-2.5 text-center font-mono text-[10px] text-zinc-400">
                Tap ✅ Done or ⏳ Shift above to trigger live webhook + streak update
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
