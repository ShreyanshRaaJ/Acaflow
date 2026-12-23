import type { ReminderChannel } from "@/types/acaflow";

export interface DispatchMessageResult {
  ok: boolean;
  channel: ReminderChannel;
  status: "sent" | "simulated" | "failed";
  externalMessageId: string;
  error?: string;
}

export interface TelegramInlineButton {
  text: string;
  callback_data: string;
}

export function buildCheckinInlineKeyboard(
  logId: string
): TelegramInlineButton[][] {
  return [
    [
      { text: "✅ Done", callback_data: `done:${logId}` },
      { text: "⏳ Shift Tomorrow", callback_data: `shift:${logId}` },
      { text: "Skip", callback_data: `skip:${logId}` },
    ],
  ];
}

export async function sendTelegramReminder(params: {
  chatId: string;
  text: string;
  logId: string;
}): Promise<DispatchMessageResult> {
  const botToken = process.env.TELEGRAM_BOT_TOKEN;
  if (!botToken) {
    return {
      ok: true,
      channel: "telegram",
      status: "simulated",
      externalMessageId: `sim_tg_${Date.now()}`,
    };
  }

  try {
    const res = await fetch(
      `https://api.telegram.org/bot${botToken}/sendMessage`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          chat_id: params.chatId,
          text: params.text,
          reply_markup: {
            inline_keyboard: buildCheckinInlineKeyboard(params.logId),
          },
        }),
      }
    );

    const data = (await res.json()) as {
      ok?: boolean;
      result?: { message_id?: number };
      description?: string;
    };

    if (!res.ok || !data.ok) {
      return {
        ok: false,
        channel: "telegram",
        status: "failed",
        externalMessageId: "",
        error: data.description ?? `Telegram HTTP ${res.status}`,
      };
    }

    return {
      ok: true,
      channel: "telegram",
      status: "sent",
      externalMessageId: String(data.result?.message_id ?? Date.now()),
    };
  } catch (err) {
    return {
      ok: false,
      channel: "telegram",
      status: "failed",
      externalMessageId: "",
      error: err instanceof Error ? err.message : "Telegram dispatch error",
    };
  }
}

export async function editTelegramMessageText(params: {
  chatId: string | number;
  messageId: number;
  text: string;
}): Promise<{ ok: boolean; simulated?: boolean }> {
  const botToken = process.env.TELEGRAM_BOT_TOKEN;
  if (!botToken) {
    return { ok: true, simulated: true };
  }

  try {
    const res = await fetch(
      `https://api.telegram.org/bot${botToken}/editMessageText`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          chat_id: params.chatId,
          message_id: params.messageId,
          text: params.text,
        }),
      }
    );
    return { ok: res.ok };
  } catch {
    return { ok: false };
  }
}

export async function answerTelegramCallbackQuery(params: {
  callbackQueryId: string;
  text: string;
}): Promise<void> {
  const botToken = process.env.TELEGRAM_BOT_TOKEN;
  if (!botToken) return;
  try {
    await fetch(
      `https://api.telegram.org/bot${botToken}/answerCallbackQuery`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          callback_query_id: params.callbackQueryId,
          text: params.text,
        }),
      }
    );
  } catch {
    // Non-fatal
  }
}

/**
 * Phase-2 Ready WhatsApp Cloud API Adapter
 */
export async function sendWhatsAppReminder(params: {
  toPhone: string;
  text: string;
}): Promise<DispatchMessageResult> {
  const token = process.env.WHATSAPP_TOKEN;
  const phoneNumberId = process.env.WHATSAPP_PHONE_NUMBER_ID;

  if (!token || !phoneNumberId) {
    return {
      ok: true,
      channel: "whatsapp",
      status: "simulated",
      externalMessageId: `sim_wa_${Date.now()}`,
    };
  }

  try {
    const cleanedPhone = params.toPhone.replace(/[^\d]/g, "");
    const res = await fetch(
      `https://graph.facebook.com/v20.0/${phoneNumberId}/messages`,
      {
        method: "POST",
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          messaging_product: "whatsapp",
          to: cleanedPhone,
          type: "text",
          text: { body: params.text },
        }),
      }
    );

    const data = (await res.json()) as {
      messages?: Array<{ id?: string }>;
      error?: { message?: string };
    };

    if (!res.ok) {
      return {
        ok: false,
        channel: "whatsapp",
        status: "failed",
        externalMessageId: "",
        error: data.error?.message ?? `WhatsApp HTTP ${res.status}`,
      };
    }

    return {
      ok: true,
      channel: "whatsapp",
      status: "sent",
      externalMessageId: data.messages?.[0]?.id ?? `wa_${Date.now()}`,
    };
  } catch (err) {
    return {
      ok: false,
      channel: "whatsapp",
      status: "failed",
      externalMessageId: "",
      error: err instanceof Error ? err.message : "WhatsApp dispatch error",
    };
  }
}

/**
 * Phase-2 Ready Resend Email Digest Adapter
 */
export async function sendResendEmailDigest(params: {
  toEmail: string;
  subject: string;
  text: string;
}): Promise<DispatchMessageResult> {
  const apiKey = process.env.RESEND_API_KEY;
  const fromEmail = process.env.RESEND_FROM_EMAIL || "reminders@acaflow.in";

  if (!apiKey) {
    return {
      ok: true,
      channel: "email",
      status: "simulated",
      externalMessageId: `sim_email_${Date.now()}`,
    };
  }

  try {
    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        from: fromEmail,
        to: [params.toEmail],
        subject: params.subject,
        text: params.text,
      }),
    });

    const data = (await res.json()) as { id?: string; message?: string };
    if (!res.ok) {
      return {
        ok: false,
        channel: "email",
        status: "failed",
        externalMessageId: "",
        error: data.message ?? `Resend HTTP ${res.status}`,
      };
    }

    return {
      ok: true,
      channel: "email",
      status: "sent",
      externalMessageId: data.id ?? `email_${Date.now()}`,
    };
  } catch (err) {
    return {
      ok: false,
      channel: "email",
      status: "failed",
      externalMessageId: "",
      error: err instanceof Error ? err.message : "Resend dispatch error",
    };
  }
}
