import { NextRequest } from "next/server";
import { verifyAdminApiSession } from "@/lib/supabase-server";
import { POST as cronDispatchPost } from "@/app/api/cron/dispatch/route";

export async function POST(req: NextRequest) {
  // 1. Verify authenticated Supabase session + profiles.role === 'admin' FIRST
  const guard = await verifyAdminApiSession();
  if (!guard.ok) return guard.response;

  const body = (await req.json().catch(() => ({}))) as {
    dryRun?: boolean;
    forceSlot?: "morning" | "checkin";
  };

  const cronSecret = process.env.CRON_SECRET?.trim() || "";
  const headers = new Headers({ "Content-Type": "application/json" });
  if (cronSecret) {
    headers.set("Authorization", `Bearer ${cronSecret}`);
  }

  const internalReq = new NextRequest(
    new URL("/api/cron/dispatch", req.url),
    {
      method: "POST",
      headers,
      body: JSON.stringify({
        dryRun: body.dryRun ?? true,
        ...(body.forceSlot ? { forceSlot: body.forceSlot } : {}),
      }),
    }
  );

  return cronDispatchPost(internalReq);
}
