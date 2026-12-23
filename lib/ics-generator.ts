import type { AcademicEvent } from "@/types/acaflow";
import { addDaysToDateStr, getEventTypeLabel } from "@/lib/utils";

function escapeIcsText(value: string): string {
  return value
    .replace(/\\/g, "\\\\")
    .replace(/;/g, "\\;")
    .replace(/,/g, "\\,")
    .replace(/\r?\n/g, "\\n");
}

/**
 * RFC 5545 Section 3.1 line folding: lines MUST NOT be longer than 75 octets.
 */
export function foldIcsLine(line: string): string {
  const maxLen = 75;
  if (line.length <= maxLen) return line;
  const chunks: string[] = [];
  let cursor = 0;
  chunks.push(line.slice(0, maxLen));
  cursor = maxLen;
  while (cursor < line.length) {
    chunks.push(" " + line.slice(cursor, cursor + maxLen - 1));
    cursor += maxLen - 1;
  }
  return chunks.join("\r\n");
}

function toIcsDateValue(dateStr: string): string {
  return dateStr.replace(/-/g, "");
}

function toIcsUtcStamp(date: Date): string {
  const y = date.getUTCFullYear();
  const m = String(date.getUTCMonth() + 1).padStart(2, "0");
  const d = String(date.getUTCDate()).padStart(2, "0");
  const hh = String(date.getUTCHours()).padStart(2, "0");
  const mm = String(date.getUTCMinutes()).padStart(2, "0");
  const ss = String(date.getUTCSeconds()).padStart(2, "0");
  return `${y}${m}${d}T${hh}${mm}${ss}Z`;
}

export function generateIcsCalendar(
  events: AcademicEvent[],
  calendarName = "AcaFlow Academic Calendar",
  now: Date = new Date()
): string {
  const dtStamp = toIcsUtcStamp(now);
  const rawLines: string[] = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//AcaFlow//Exam-Aware Academic Calendar//EN",
    "CALSCALE:GREGORIAN",
    "METHOD:PUBLISH",
    `X-WR-CALNAME:${escapeIcsText(calendarName)}`,
    "X-WR-TIMEZONE:Asia/Kolkata",
  ];

  for (const evt of events) {
    const dtStart = toIcsDateValue(evt.start_date);
    // RFC 5545: VALUE=DATE DTEND is non-inclusive, so add 1 day to inclusive end_date
    const exclusiveEnd = addDaysToDateStr(evt.end_date, 1);
    const dtEnd = toIcsDateValue(exclusiveEnd);
    const category = getEventTypeLabel(evt.event_type);
    const description = [
      `Category: ${category}`,
      `Stress Weight: ${evt.stress_weight}/5`,
      evt.stress_weight >= 4
        ? "AcaFlow Maintenance Mode triggers automatically 5 days prior."
        : "Standard semester pacing.",
      evt.notes ? `Notes: ${evt.notes}` : "",
    ]
      .filter(Boolean)
      .join("\n");

    rawLines.push(
      "BEGIN:VEVENT",
      `UID:${escapeIcsText(evt.id)}@acaflow.in`,
      `DTSTAMP:${dtStamp}`,
      `DTSTART;VALUE=DATE:${dtStart}`,
      `DTEND;VALUE=DATE:${dtEnd}`,
      `SUMMARY:${escapeIcsText(evt.title)}`,
      `DESCRIPTION:${escapeIcsText(description)}`,
      `CATEGORIES:${escapeIcsText(category.toUpperCase())}`,
      "TRANSP:TRANSPARENT",
      "END:VEVENT"
    );
  }

  rawLines.push("END:VCALENDAR");

  return rawLines.map(foldIcsLine).join("\r\n") + "\r\n";
}
