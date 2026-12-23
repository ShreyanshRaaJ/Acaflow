import { NextRequest, NextResponse } from "next/server";
import { getSupabaseAdminClient } from "@/lib/supabase";
import {
  getPublicCalendarFromStore,
  getServerStore,
  incrementPublicCalendarCloneCount,
} from "@/lib/server-store";
import { generateId } from "@/lib/utils";

export async function GET(
  _req: NextRequest,
  context: { params: Promise<{ slug: string }> }
) {
  const { slug } = await context.params;
  const supabase = getSupabaseAdminClient();

  if (supabase) {
    const { data: calendar } = await supabase
      .from("academic_calendars")
      .select("*")
      .eq("share_slug", slug)
      .eq("is_public", true)
      .maybeSingle();

    if (calendar) {
      const { data: events } = await supabase
        .from("academic_events")
        .select("*")
        .eq("calendar_id", calendar.id)
        .order("start_date", { ascending: true });

      return NextResponse.json({
        ok: true,
        source: "supabase",
        calendar,
        events: events ?? [],
      });
    }
  }

  const entry = getPublicCalendarFromStore(slug);
  if (!entry) {
    return NextResponse.json(
      { ok: false, error: `Public calendar "${slug}" not found.` },
      { status: 404 }
    );
  }

  return NextResponse.json({
    ok: true,
    source: "demo_store",
    calendar: entry.calendar,
    events: entry.events,
    cloneCount: entry.cloneCount,
  });
}

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ slug: string }> }
) {
  const { slug } = await context.params;
  const body = (await req.json().catch(() => ({}))) as {
    targetUserId?: string;
    targetCalendarTitle?: string;
  };

  const supabase = getSupabaseAdminClient();
  if (supabase && body.targetUserId) {
    const { data: sourceCal, error: calErr } = await supabase
      .from("academic_calendars")
      .select("*")
      .eq("share_slug", slug)
      .eq("is_public", true)
      .maybeSingle();

    if (calErr || !sourceCal) {
      return NextResponse.json(
        { ok: false, error: "Shared calendar not found." },
        { status: 404 }
      );
    }

    const { data: sourceEvents } = await supabase
      .from("academic_events")
      .select("*")
      .eq("calendar_id", sourceCal.id);

    const newSlug = `${slug}-clone-${Date.now().toString(36)}`;
    const { data: createdCal, error: createErr } = await supabase
      .from("academic_calendars")
      .insert({
        owner_id: body.targetUserId,
        title: body.targetCalendarTitle || `${sourceCal.title} (Cloned)`,
        institution: sourceCal.institution,
        share_slug: newSlug,
        is_public: false,
      })
      .select()
      .single();

    if (createErr || !createdCal) {
      return NextResponse.json(
        { ok: false, error: createErr?.message || "Failed to clone calendar." },
        { status: 500 }
      );
    }

    const clonedRows = (sourceEvents ?? []).map((evt) => ({
      calendar_id: createdCal.id,
      title: evt.title,
      event_type: evt.event_type,
      start_date: evt.start_date,
      end_date: evt.end_date,
      stress_weight: evt.stress_weight,
    }));

    if (clonedRows.length > 0) {
      const { error: insertErr } = await supabase
        .from("academic_events")
        .insert(clonedRows);
      if (insertErr) {
        await supabase
          .from("academic_calendars")
          .delete()
          .eq("id", createdCal.id);
        return NextResponse.json(
          { ok: false, error: insertErr.message },
          { status: 500 }
        );
      }
    }

    return NextResponse.json({
      ok: true,
      source: "supabase",
      clonedCount: clonedRows.length,
      calendar: createdCal,
      events: clonedRows,
    });
  }

  const store = getServerStore();
  const entry = getPublicCalendarFromStore(slug);
  if (!entry) {
    return NextResponse.json(
      { ok: false, error: `Shared calendar "${slug}" not found.` },
      { status: 404 }
    );
  }

  const newCalendarId = generateId("cal_clone");
  const clonedEvents = entry.events.map((evt) => ({
    ...evt,
    id: generateId("evt_clone"),
    calendar_id: newCalendarId,
  }));

  store.events = clonedEvents;
  const cloneCount = incrementPublicCalendarCloneCount(slug);

  return NextResponse.json({
    ok: true,
    source: "demo_store",
    clonedCount: clonedEvents.length,
    cloneCount,
    calendar: {
      ...entry.calendar,
      id: newCalendarId,
      title: body.targetCalendarTitle || `${entry.calendar.title} (Cloned)`,
    },
    events: clonedEvents,
  });
}
