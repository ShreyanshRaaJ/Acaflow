import { NextRequest, NextResponse } from "next/server";
import { createTelegramLinkToken } from "@/lib/server-store";
import { generateStatelessTelegramToken } from "@/lib/telegram-token";
import { DEFAULT_USER_PROFILE } from "@/lib/seed-data";
import { getTelegramWebhookUrl } from "@/lib/app-url";

export async function POST(req: NextRequest) {
  const body = (await req.json().catch(() => ({}))) as { userId?: string };
  const userId = body.userId || DEFAULT_USER_PROFILE.id;

  // Stateless HMAC-signed token works across Vercel serverless cold starts
  const signed = generateStatelessTelegramToken(userId, 600);
  // Also retain in-memory copy for local single-process testing
  createTelegramLinkToken(userId, 10 * 60 * 1000);

  const botUsername = (
    process.env.NEXT_PUBLIC_TELEGRAM_BOT_USERNAME?.trim() ||
    "Acaflow_cluster_bot"
  ).replace(/^@/, "");

  const deepLink = `https://t.me/${botUsername}?start=${signed.token}`;

  return NextResponse.json({
    ok: true,
    token: signed.token,
    botUsername,
    deepLink,
    webhookUrl: getTelegramWebhookUrl(),
    expiresAt: new Date(signed.expiresAt).toISOString(),
    expiresInSeconds: 600,
    instructions:
      "Tap the deep-link to open Telegram and press Start. Zero phone number sharing required.",
  });
}
