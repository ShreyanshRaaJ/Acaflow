import crypto from "crypto";

const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function getSigningSecret(): string {
  return (
    process.env.TELEGRAM_WEBHOOK_SECRET?.trim() ||
    process.env.TELEGRAM_BOT_TOKEN?.trim() ||
    process.env.CRON_SECRET?.trim() ||
    "acaflow-local-dev-signing-secret"
  );
}

/**
 * 16 lowercase hex chars (64-bit MAC, strictly `[0-9a-f]`, never contains `_`).
 */
function signPayloadHex(payload: string): string {
  return crypto
    .createHmac("sha256", getSigningSecret())
    .update(payload)
    .digest("hex")
    .slice(0, 16);
}

/**
 * Generates a stateless, HMAC-signed Telegram `/start` deep-link token.
 * Guaranteed <= 64 chars using ONLY Telegram-safe `[0-9a-z_]` characters,
 * with zero delimiter collisions (`_` never appears inside hex/base36 segments).
 */
export function generateStatelessTelegramToken(
  userId: string,
  ttlSeconds = 600
): { token: string; expiresAt: number } {
  const expSec = Math.floor(Date.now() / 1000) + ttlSeconds;
  const expB36 = expSec.toString(36); // 6-7 chars, [0-9a-z]

  let prefix: string;
  let encodedUser: string;

  if (UUID_REGEX.test(userId)) {
    prefix = "u";
    encodedUser = userId.replace(/-/g, "").toLowerCase(); // 32 hex chars
  } else {
    prefix = "d";
    encodedUser = Buffer.from(userId, "utf8").toString("hex").slice(0, 32);
  }

  const payload = `${prefix}_${encodedUser}_${expB36}`;
  const sig = signPayloadHex(payload); // 16 hex chars
  const token = `${payload}_${sig}`; // max 59 chars (<= 64 Telegram limit)

  return {
    token,
    expiresAt: expSec * 1000,
  };
}

export function verifyStatelessTelegramToken(token: string): {
  ok: boolean;
  userId?: string;
  reason?: string;
} {
  const trimmed = token.trim();
  const parts = trimmed.split("_");
  if (parts.length !== 4) {
    return { ok: false, reason: "Invalid pairing token format." };
  }

  const [prefix, encodedUser, expB36, providedSig] = parts;
  if (!prefix || !encodedUser || !expB36 || !providedSig) {
    return { ok: false, reason: "Incomplete pairing token." };
  }

  const payload = `${prefix}_${encodedUser}_${expB36}`;
  const expectedSig = signPayloadHex(payload);

  const a = Buffer.from(providedSig, "utf8");
  const b = Buffer.from(expectedSig, "utf8");
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) {
    return { ok: false, reason: "Invalid or tampered pairing token." };
  }

  const expSec = parseInt(expB36, 36);
  if (!Number.isFinite(expSec) || Math.floor(Date.now() / 1000) > expSec) {
    return { ok: false, reason: "Pairing token expired (10-minute limit)." };
  }

  if (prefix === "u") {
    if (!/^[0-9a-f]{32}$/.test(encodedUser)) {
      return { ok: false, reason: "Corrupted user identifier in token." };
    }
    const uuid = `${encodedUser.slice(0, 8)}-${encodedUser.slice(8, 12)}-${encodedUser.slice(12, 16)}-${encodedUser.slice(16, 20)}-${encodedUser.slice(20, 32)}`;
    return { ok: true, userId: uuid };
  }

  if (prefix === "d") {
    try {
      const userId = Buffer.from(encodedUser, "hex").toString("utf8");
      if (!userId) return { ok: false, reason: "Empty demo user identifier." };
      return { ok: true, userId };
    } catch {
      return { ok: false, reason: "Corrupted demo identifier in token." };
    }
  }

  return { ok: false, reason: "Unknown pairing token type." };
}
