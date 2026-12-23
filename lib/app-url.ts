export const DEFAULT_APP_URL = "https://acaflow.clusterdigital.in";

/**
 * Returns the canonical public application URL with no trailing slash.
 * Uses `NEXT_PUBLIC_APP_URL` when configured, falling back to the
 * production AWS Amplify domain `https://acaflow.clusterdigital.in`.
 */
export function getAppUrl(): string {
  const raw = process.env.NEXT_PUBLIC_APP_URL || DEFAULT_APP_URL;
  return raw.trim().replace(/\/+$/, "");
}

export function getTelegramWebhookUrl(): string {
  return `${getAppUrl()}/api/webhooks/telegram`;
}

export function getCronDispatchUrl(): string {
  return `${getAppUrl()}/api/cron/dispatch`;
}
