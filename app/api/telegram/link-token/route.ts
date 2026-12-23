import { NextRequest, NextResponse } from "next/server";
import { createTelegramLinkToken } from "@/lib/server-store";
import { DEFAULT_USER_PROFILE } from "@/lib/seed-data";
import { getTelegramWebhookUrl } from "@/lib/app-url";

export async function POST(req: NextRequest) {
  const body = (await req.json().catch(() => ({}))) as { userId?: string };
  const userId = body.userId || DEFAULT_USER_PROFILE.id;

  const record = createTelegramLinkToken(userId, 10 * 60 * 1000);
  const botUsername = (
    process.env.NEXT_PUBLIC_TELEGRAM_BOT_USERNAME || "AcaFlowBot"
  ).replace(/^@/, "");

  const deepLink = `https://t.me/${botUsername}?start=${record.token}`;

  return NextResponse.json({
    ok: true,
    token: record.token,
    botUsername,
    deepLink,
    webhookUrl: getTelegramWebhookUrl(),
    expiresAt: new Date(record.expiresAt).toISOString(),
    expiresInSeconds: 600,
    instructions:
      "Tap the deep-link to open Telegram and press Start. Zero phone number sharing required.",
  });
}
