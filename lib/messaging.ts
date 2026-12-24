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
  callback_data?: string;
  url?: string;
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

/**
 * Low-level Telegram sendMessage helper with explicit error body logging.
 * Never swallows Telegram API errors silently.
 */
export async function sendTelegramTextMessage(params: {
  chatId: string | number;
  text: string;
  inlineKeyboard?: TelegramInlineButton[][];
}): Promise<DispatchMessageResult> {
  const botToken = process.env.TELEGRAM_BOT_TOKEN?.trim();
  if (!botToken) {
    console.warn(
      "[telegram] TELEGRAM_BOT_TOKEN is not set; simulating sendMessage."
    );
    return {
      ok: true,
      channel: "telegram",
      status: "simulated",
      externalMessageId: `sim_tg_${Date.now()}`,
    };
  }

  const bodyPayload: Record<string, unknown> = {
    chat_id: params.chatId,
    text: params.text,
  };
  if (params.inlineKeyboard && params.inlineKeyboard.length > 0) {
    bodyPayload.reply_markup = { inline_keyboard: params.inlineKeyboard };
  }

  try {
    const res = await fetch(
      `https://api.telegram.org/bot${botToken}/sendMessage`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(bodyPayload),
      }
    );

    const rawText = await res.text();
    let parsed: {
      ok?: boolean;
      result?: { message_id?: number };
      description?: string;
    } = {};
    try {
      parsed = JSON.parse(rawText) as typeof parsed;
    } catch {
      // Non-JSON error body
    }

    if (!res.ok || !parsed.ok) {
      console.error(
        `[telegram] sendMessage failed (HTTP ${res.status}):`,
        rawText
      );
      return {
        ok: false,
        channel: "telegram",
        status: "failed",
        externalMessageId: "",
        error: parsed.description || rawText || `Telegram HTTP ${res.status}`,
      };
    }

    return {
      ok: true,
      channel: "telegram",
      status: "sent",
      externalMessageId: String(parsed.result?.message_id ?? Date.now()),
    };
  } catch (err) {
    const message =
      err instanceof Error ? err.message : "Telegram sendMessage network error";
    console.error("[telegram] sendMessage exception:", err);
    return {
      ok: false,
      channel: "telegram",
      status: "failed",
      externalMessageId: "",
      error: message,
    };
  }
}

export async function sendTelegramReminder(params: {
  chatId: string;
  text: string;
  logId: string;
}): Promise<DispatchMessageResult> {
  return sendTelegramTextMessage({
    chatId: params.chatId,
    text: params.text,
    inlineKeyboard: buildCheckinInlineKeyboard(params.logId),
  });
}

export async function editTelegramMessageText(params: {
  chatId: string | number;
  messageId: number;
  text: string;
}): Promise<{ ok: boolean; simulated?: boolean; error?: string }> {
  const botToken = process.env.TELEGRAM_BOT_TOKEN?.trim();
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
    const rawText = await res.text();
    if (!res.ok) {
      console.error(
        `[telegram] editMessageText failed (HTTP ${res.status}):`,
        rawText
      );
      return { ok: false, error: rawText };
    }
    return { ok: true };
  } catch (err) {
    console.error("[telegram] editMessageText exception:", err);
    return {
      ok: false,
      error: err instanceof Error ? err.message : "editMessageText failed",
    };
  }
}

export async function answerTelegramCallbackQuery(params: {
  callbackQueryId: string;
  text: string;
}): Promise<void> {
  const botToken = process.env.TELEGRAM_BOT_TOKEN?.trim();
  if (!botToken) return;
  try {
    const res = await fetch(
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
    if (!res.ok) {
      console.error(
        `[telegram] answerCallbackQuery failed (HTTP ${res.status}):`,
        await res.text()
      );
    }
  } catch (err) {
    console.error("[telegram] answerCallbackQuery exception:", err);
  }
}

/**
 * Phase-2 Ready WhatsApp Cloud API Adapter
 */
export async function sendWhatsAppReminder(params: {
  toPhone: string;
  text: string;
}): Promise<DispatchMessageResult> {
  const token = process.env.WHATSAPP_TOKEN?.trim();
  const phoneNumberId = process.env.WHATSAPP_PHONE_NUMBER_ID?.trim();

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

    const rawText = await res.text();
    let data: {
      messages?: Array<{ id?: string }>;
      error?: { message?: string };
    } = {};
    try {
      data = JSON.parse(rawText) as typeof data;
    } catch {
      // ignore
    }

    if (!res.ok) {
      console.error(`[whatsapp] send failed (HTTP ${res.status}):`, rawText);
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
    console.error("[whatsapp] exception:", err);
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
  const apiKey = process.env.RESEND_API_KEY?.trim();
  const fromEmail =
    process.env.RESEND_FROM_EMAIL?.trim() ||
    "reminders@acaflow.clusterdigital.in";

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

    const rawText = await res.text();
    let data: { id?: string; message?: string } = {};
    try {
      data = JSON.parse(rawText) as typeof data;
    } catch {
      // ignore
    }
    if (!res.ok) {
      console.error(`[resend] send failed (HTTP ${res.status}):`, rawText);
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
    console.error("[resend] exception:", err);
    return {
      ok: false,
      channel: "email",
      status: "failed",
      externalMessageId: "",
      error: err instanceof Error ? err.message : "Resend dispatch error",
    };
  }
}
