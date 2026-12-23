import { NextRequest, NextResponse } from "next/server";
import { generateIcsCalendar } from "@/lib/ics-generator";
import {
  getPublicCalendarFromStore,
  getServerStore,
} from "@/lib/server-store";
import type { AcademicEvent } from "@/types/acaflow";

export async function GET(req: NextRequest) {
  const { searchParams } = new URL(req.url);
  const slug = searchParams.get("slug");
  const store = getServerStore();

  let events: AcademicEvent[] = store.events;
  let calName = "AcaFlow Academic Calendar";

  if (slug) {
    const pub = getPublicCalendarFromStore(slug);
    if (pub) {
      events = pub.events;
      calName = pub.calendar.title;
    }
  }

  const icsBody = generateIcsCalendar(events, calName);
  const safeFilename = calName
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/(^-|-$)/g, "");

  return new NextResponse(icsBody, {
    status: 200,
    headers: {
      "Content-Type": "text/calendar; charset=utf-8",
      "Content-Disposition": `attachment; filename="${safeFilename || "acaflow-calendar"}.ics"`,
      "Cache-Control": "no-store",
    },
  });
}

export async function POST(req: NextRequest) {
  const body = (await req.json().catch(() => ({}))) as {
    title?: string;
    events?: AcademicEvent[];
  };

  const store = getServerStore();
  const events =
    Array.isArray(body.events) && body.events.length > 0
      ? body.events
      : store.events;
  const calName = body.title || "AcaFlow Academic Calendar";
  const icsBody = generateIcsCalendar(events, calName);

  return new NextResponse(icsBody, {
    status: 200,
    headers: {
      "Content-Type": "text/calendar; charset=utf-8",
      "Content-Disposition": 'attachment; filename="acaflow-calendar.ics"',
      "Cache-Control": "no-store",
    },
  });
}
