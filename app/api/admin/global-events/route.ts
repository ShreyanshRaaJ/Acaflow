import { NextRequest, NextResponse } from "next/server";
import {
  GLOBAL_EVENTS_SLUG,
  verifyAdminApiSession,
} from "@/lib/supabase-server";
import { getSupabaseAdminClient } from "@/lib/supabase";
import type { EventType } from "@/types/acaflow";

const VALID_EVENT_TYPES: EventType[] = [
  "holiday",
  "assignment",
  "viva",
  "practical",
  "midsem",
  "exam",
  "endsem",
];

const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const DATE_REGEX = /^\d{4}-\d{2}-\d{2}$/;

async function ensureGlobalCalendarId(
  ownerId: string,
  ownerEmail: string,
  ownerName: string
): Promise<{ id: string | null; error?: string }> {
  const supabase = getSupabaseAdminClient();
  if (!supabase) {
    return { id: null, error: "SUPABASE_SERVICE_ROLE_KEY is not configured." };
  }

  const { data: existing } = await supabase
    .from("academic_calendars")
    .select("id")
    .eq("share_slug", GLOBAL_EVENTS_SLUG)
    .maybeSingle();

  if (existing?.id) return { id: existing.id as string };

  // Ensure owner exists in `public.users` to satisfy FK constraint
  await supabase.from("users").upsert(
    {
      id: ownerId,
      email: ownerEmail || `${ownerId}@acaflow.clusterdigital.in`,
      full_name: ownerName || "Admin",
      timezone: "Asia/Kolkata",
    },
    { onConflict: "id" }
  );

  const { data: created, error } = await supabase
    .from("academic_calendars")
    .insert({
      owner_id: ownerId,
      title: "AcaFlow Global Academic & Exam Updates",
      institution: "Official Global Announcements",
      share_slug: GLOBAL_EVENTS_SLUG,
      is_public: true,
    })
    .select("id")
    .single();

  if (error || !created) {
    return {
      id: null,
      error: error?.message || "Failed to initialize global calendar.",
    };
  }

  return { id: created.id as string };
}

export async function POST(req: NextRequest) {
  const guard = await verifyAdminApiSession();
  if (!guard.ok) return guard.response;

  const body = (await req.json().catch(() => null)) as {
    title?: string;
    event_type?: string;
    start_date?: string;
    end_date?: string;
    stress_weight?: number;
  } | null;

  const title = body?.title?.trim() || "";
  const eventType = (body?.event_type || "exam").toLowerCase() as EventType;
  const startDate = body?.start_date?.trim() || "";
  const endDate = body?.end_date?.trim() || startDate;
  const stressWeight = Number(body?.stress_weight ?? 4);

  if (
    !title ||
    !VALID_EVENT_TYPES.includes(eventType) ||
    !DATE_REGEX.test(startDate) ||
    !DATE_REGEX.test(endDate) ||
    endDate < startDate ||
    !Number.isInteger(stressWeight) ||
    stressWeight < 0 ||
    stressWeight > 5
  ) {
    return NextResponse.json(
      { ok: false, error: "Invalid event fields or date range." },
      { status: 400 }
    );
  }

  const cal = await ensureGlobalCalendarId(
    guard.auth.user.id,
    guard.auth.email,
    guard.auth.fullName
  );
  if (!cal.id) {
    return NextResponse.json(
      { ok: false, error: cal.error || "Global calendar unavailable." },
      { status: 500 }
    );
  }

  const supabase = getSupabaseAdminClient()!;
  const { data, error } = await supabase
    .from("academic_events")
    .insert({
      calendar_id: cal.id,
      title,
      event_type: eventType,
      start_date: startDate,
      end_date: endDate,
      stress_weight: stressWeight,
    })
    .select("*")
    .single();

  if (error) {
    console.error("[api/admin/global-events] POST error:", error);
    return NextResponse.json(
      { ok: false, error: error.message },
      { status: 500 }
    );
  }

  return NextResponse.json({ ok: true, event: data });
}

export async function PATCH(req: NextRequest) {
  const guard = await verifyAdminApiSession();
  if (!guard.ok) return guard.response;

  const body = (await req.json().catch(() => null)) as {
    id?: string;
    title?: string;
    event_type?: string;
    start_date?: string;
    end_date?: string;
    stress_weight?: number;
  } | null;

  const id = body?.id?.trim() || "";
  if (!UUID_REGEX.test(id)) {
    return NextResponse.json(
      { ok: false, error: "Invalid event id." },
      { status: 400 }
    );
  }

  const patch: Record<string, unknown> = {};
  if (typeof body?.title === "string" && body.title.trim()) {
    patch.title = body.title.trim();
  }
  if (
    typeof body?.event_type === "string" &&
    VALID_EVENT_TYPES.includes(body.event_type as EventType)
  ) {
    patch.event_type = body.event_type;
  }
  if (typeof body?.start_date === "string" && DATE_REGEX.test(body.start_date)) {
    patch.start_date = body.start_date;
  }
  if (typeof body?.end_date === "string" && DATE_REGEX.test(body.end_date)) {
    patch.end_date = body.end_date;
  }
  if (
    typeof body?.stress_weight === "number" &&
    Number.isInteger(body.stress_weight) &&
    body.stress_weight >= 0 &&
    body.stress_weight <= 5
  ) {
    patch.stress_weight = body.stress_weight;
  }

  const supabase = getSupabaseAdminClient();
  if (!supabase) {
    return NextResponse.json(
      { ok: false, error: "SUPABASE_SERVICE_ROLE_KEY is not configured." },
      { status: 503 }
    );
  }

  const { data, error } = await supabase
    .from("academic_events")
    .update(patch)
    .eq("id", id)
    .select("*")
    .maybeSingle();

  if (error) {
    console.error("[api/admin/global-events] PATCH error:", error);
    return NextResponse.json(
      { ok: false, error: error.message },
      { status: 500 }
    );
  }

  return NextResponse.json({ ok: true, event: data });
}

export async function DELETE(req: NextRequest) {
  const guard = await verifyAdminApiSession();
  if (!guard.ok) return guard.response;

  const { searchParams } = new URL(req.url);
  const id = searchParams.get("id")?.trim() || "";
  if (!UUID_REGEX.test(id)) {
    return NextResponse.json(
      { ok: false, error: "Invalid event id." },
      { status: 400 }
    );
  }

  const supabase = getSupabaseAdminClient();
  if (!supabase) {
    return NextResponse.json(
      { ok: false, error: "SUPABASE_SERVICE_ROLE_KEY is not configured." },
      { status: 503 }
    );
  }

  const { error } = await supabase.from("academic_events").delete().eq("id", id);
  if (error) {
    console.error("[api/admin/global-events] DELETE error:", error);
    return NextResponse.json(
      { ok: false, error: error.message },
      { status: 500 }
    );
  }

  return NextResponse.json({ ok: true, deletedId: id });
}
