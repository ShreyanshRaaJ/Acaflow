"use client";

import React, { use, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowRight,
  CalendarDays,
  CheckCircle2,
  CopyCheck,
  Download,
  Loader2,
  Users,
} from "lucide-react";
import type { AcademicCalendar, AcademicEvent } from "@/types/acaflow";
import { resolvePublicCalendarBySlug } from "@/lib/seed-data";
import { useAcaFlow } from "@/lib/demo-store";
import {
  EditorialButton,
  EventTypePill,
  StressBadge,
} from "@/components/ui/Primitives";
import { formatShortDate } from "@/lib/utils";
import { getAppUrl } from "@/lib/app-url";

export default function PublicShareCalendarPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = use(params);
  const router = useRouter();
  const { state, cloneSharedCalendar } = useAcaFlow();

  const seeded = useMemo(
    () =>
      resolvePublicCalendarBySlug(slug, state.activeYear) ??
      resolvePublicCalendarBySlug("btech-sem2", state.activeYear),
    [slug, state.activeYear]
  );

  const [calendar, setCalendar] = useState<AcademicCalendar | null>(
    seeded?.calendar ?? null
  );
  const [events, setEvents] = useState<AcademicEvent[]>(seeded?.events ?? []);
  const [cloneCount, setCloneCount] = useState<number>(
    seeded?.cloneCount ?? 418
  );
  const [cloning, setCloning] = useState(false);
  const [clonedDone, setClonedDone] = useState(false);

  useEffect(() => {
    if (seeded) {
      setCalendar(seeded.calendar);
      setEvents(seeded.events);
    }
  }, [seeded]);

  useEffect(() => {
    let active = true;
    fetch(`/api/calendars/clone/${encodeURIComponent(slug)}`)
      .then((r) => (r.ok ? r.json() : null))
      .then(
        (
          data: {
            ok?: boolean;
            calendar?: AcademicCalendar;
            events?: AcademicEvent[];
            cloneCount?: number;
          } | null
        ) => {
          if (!active || !data?.ok || !data.calendar) return;
          setCalendar(data.calendar);
          setEvents(data.events ?? []);
          if (typeof data.cloneCount === "number") {
            setCloneCount(data.cloneCount);
          }
        }
      )
      .catch(() => {
        // Keep seeded fallback
      });
    return () => {
      active = false;
    };
  }, [slug]);

  const highStressCount = useMemo(
    () => events.filter((e) => e.stress_weight >= 4).length,
    [events]
  );

  const handleCloneEntireSemester = async () => {
    setCloning(true);
    try {
      const res = await fetch(
        `/api/calendars/clone/${encodeURIComponent(slug)}`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({}),
        }
      );
      const data = (await res.json().catch(() => ({}))) as {
        cloneCount?: number;
      };
      if (typeof data.cloneCount === "number") {
        setCloneCount(data.cloneCount);
      } else {
        setCloneCount((c) => c + 1);
      }
      cloneSharedCalendar(
        resolvePublicCalendarBySlug(slug, state.activeYear) ? slug : "btech-sem2"
      );
      setClonedDone(true);
    } finally {
      setCloning(false);
    }
  };

  if (!calendar) {
    return (
      <div className="mx-auto max-w-2xl px-4 py-20 text-center">
        <h1 className="font-serif text-4xl">Shared Calendar Not Found</h1>
        <p className="mt-3 text-sm text-muted">
          No public academic calendar exists at <code>/c/{slug}</code>.
        </p>
        <div className="mt-6">
          <Link href="/c/btech-sem2">
            <EditorialButton variant="primary">
              View B.Tech Sem 2 Master Calendar
            </EditorialButton>
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-[1160px] px-4 py-10 sm:px-6 lg:px-8">
      {/* Editorial Share Banner */}
      <div className="rounded-md border border-hairline bg-surface p-6 sm:p-8">
        <div className="flex flex-col justify-between gap-6 lg:flex-row lg:items-end">
          <div>
            <div className="flex flex-wrap items-center gap-2 font-mono text-[10px] uppercase tracking-widest text-[#E85D2A]">
              <span>PUBLIC VERIFIED SEMESTER LINK</span>
              <span>·</span>
              <span className="lowercase">{`${getAppUrl()}/c/${slug}`}</span>
            </div>
            <h1 className="mt-3 font-serif text-4xl leading-tight text-foreground sm:text-5xl">
              {calendar.title}
            </h1>
            <p className="mt-2 text-sm text-muted">{calendar.institution}</p>

            <div className="mt-5 flex flex-wrap items-center gap-4 font-mono text-xs text-muted">
              <span className="inline-flex items-center gap-1.5">
                <CalendarDays className="h-3.5 w-3.5 text-foreground" />
                {events.length} milestones (Jan–Dec)
              </span>
              <span className="inline-flex items-center gap-1.5">
                <Users className="h-3.5 w-3.5 text-[#2F6F5E] dark:text-[#5AB89F]" />
                {cloneCount} students cloned
              </span>
              <span>{highStressCount} exam windows (Auto Maintenance)</span>
            </div>
          </div>

          <div className="flex flex-col gap-2 sm:flex-row lg:flex-col">
            {clonedDone ? (
              <div className="flex flex-col gap-2">
                <div className="inline-flex items-center gap-2 rounded-md border border-[#2F6F5E]/40 bg-[#2F6F5E]/12 px-4 py-2.5 text-xs font-medium text-[#2F6F5E] dark:text-[#5AB89F]">
                  <CheckCircle2 className="h-4 w-4" />
                  Cloned {events.length} events into your workspace!
                </div>
                <EditorialButton
                  variant="primary"
                  size="md"
                  onClick={() => router.push("/calendar")}
                >
                  Open My Academic Calendar
                  <ArrowRight className="h-4 w-4" />
                </EditorialButton>
              </div>
            ) : (
              <EditorialButton
                variant="primary"
                size="lg"
                disabled={cloning}
                onClick={() => void handleCloneEntireSemester()}
              >
                {cloning ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    Cloning atomically...
                  </>
                ) : (
                  <>
                    <CopyCheck className="h-4 w-4" />
                    Clone Entire Semester to My Calendar
                  </>
                )}
              </EditorialButton>
            )}

            <a
              href={`/api/calendar/export.ics?slug=${encodeURIComponent(slug)}`}
            >
              <EditorialButton variant="outline" size="md" className="w-full">
                <Download className="h-4 w-4" />
                Download .ICS (Google / Apple)
              </EditorialButton>
            </a>
          </div>
        </div>
      </div>

      {/* Evergreen Public Link Switcher */}
      <div className="mt-5 flex flex-wrap items-center justify-between gap-2 rounded-md border border-hairline bg-surface-subtle/40 px-4 py-2.5 font-mono text-[11px] text-muted">
        <span>Featured verified public calendars (auto-synced yearly):</span>
        <div className="flex items-center gap-3">
          <Link
            href="/c/btech-sem2"
            className={
              slug.startsWith("btech-sem2")
                ? "font-semibold text-[#E85D2A] underline underline-offset-4"
                : "hover:text-foreground"
            }
          >
            /c/btech-sem2
          </Link>
          <Link
            href="/c/gate-cse"
            className={
              slug.startsWith("gate-cse")
                ? "font-semibold text-[#E85D2A] underline underline-offset-4"
                : "hover:text-foreground"
            }
          >
            /c/gate-cse
          </Link>
        </div>
      </div>

      {/* Full Public Schedule Table */}
      <div className="mt-6 overflow-hidden rounded-md border border-hairline bg-surface">
        <div className="border-b border-hairline px-5 py-3.5 font-mono text-xs uppercase tracking-wider text-muted">
          Complete Academic Milestone Schedule
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-hairline bg-surface-subtle/40 font-mono text-[10px] uppercase tracking-widest text-muted">
              <tr>
                <th className="px-5 py-3">Date Window</th>
                <th className="px-5 py-3">Academic Event</th>
                <th className="px-5 py-3">Type</th>
                <th className="px-5 py-3 text-right">Stress Weight</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-hairline">
              {events.map((evt) => (
                <tr key={evt.id} className="hover:bg-surface-subtle/30">
                  <td className="whitespace-nowrap px-5 py-3.5 font-mono text-xs text-muted">
                    {formatShortDate(evt.start_date)}
                    {evt.end_date !== evt.start_date
                      ? ` – ${formatShortDate(evt.end_date)}`
                      : ""}
                  </td>
                  <td className="px-5 py-3.5">
                    <div className="font-medium text-foreground">
                      {evt.title}
                    </div>
                    {evt.notes && (
                      <div className="mt-0.5 text-xs text-muted">
                        {evt.notes}
                      </div>
                    )}
                  </td>
                  <td className="whitespace-nowrap px-5 py-3.5">
                    <EventTypePill eventType={evt.event_type} />
                  </td>
                  <td className="whitespace-nowrap px-5 py-3.5 text-right">
                    <StressBadge weight={evt.stress_weight} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
