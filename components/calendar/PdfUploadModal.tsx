"use client";

import React, { useRef, useState } from "react";
import {
  CheckCircle2,
  FileUp,
  Loader2,
  Sparkles,
  Trash2,
} from "lucide-react";
import type { EventType, ParsedCalendarEvent, StressWeight } from "@/types/acaflow";
import { EditorialButton, EditorialModal } from "@/components/ui/Primitives";
import { getDefaultStressWeight } from "@/lib/utils";

interface PdfUploadModalProps {
  open: boolean;
  onClose: () => void;
  onImport: (rows: ParsedCalendarEvent[]) => void;
  activeYear: number;
}

const EVENT_TYPES: EventType[] = [
  "holiday",
  "assignment",
  "viva",
  "practical",
  "midsem",
  "exam",
  "endsem",
];

export function PdfUploadModal({
  open,
  onClose,
  onImport,
  activeYear,
}: PdfUploadModalProps) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [dragging, setDragging] = useState(false);
  const [loading, setLoading] = useState(false);
  const [modeNote, setModeNote] = useState<string>("");
  const [errorNote, setErrorNote] = useState<string>("");
  const [sourceName, setSourceName] = useState<string>("");
  const [rows, setRows] = useState<ParsedCalendarEvent[]>([]);

  const parseFile = async (file?: File, sampleName?: string) => {
    setLoading(true);
    setModeNote("");
    setErrorNote("");
    try {
      let res: Response;
      if (file) {
        setSourceName(file.name);
        const fd = new FormData();
        fd.append("file", file);
        fd.append("year", String(activeYear));
        res = await fetch("/api/calendars/parse-pdf", {
          method: "POST",
          body: fd,
        });
      } else {
        const name = sampleName || `Academic_DateSheet_${activeYear}.pdf`;
        setSourceName(name);
        res = await fetch("/api/calendars/parse-pdf", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ filename: name, year: activeYear }),
        });
      }

      const data = (await res.json()) as {
        ok?: boolean;
        mode?: string;
        model?: string;
        message?: string;
        error?: string;
        events?: ParsedCalendarEvent[];
      };

      if (!res.ok || data.ok === false) {
        setErrorNote(
          data.error ||
            "Unable to parse calendar right now. Please retry in a minute."
        );
        return;
      }

      if (Array.isArray(data.events)) {
        setRows(data.events);
        setModeNote(
          data.message ||
            (data.mode === "gemini_api"
              ? `Parsed live with ${data.model || "gemini-2.5-flash"} structured JSON schema.`
              : "Parsed via local academic calendar fallback — review & edit before importing.")
        );
      }
    } catch {
      setErrorNote(
        "Network error while contacting the calendar parser. Please retry."
      );
    } finally {
      setLoading(false);
    }
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setDragging(false);
    const file = e.dataTransfer.files[0];
    if (file) void parseFile(file);
  };

  const updateRow = (
    idx: number,
    patch: Partial<ParsedCalendarEvent>
  ) => {
    setRows((prev) =>
      prev.map((row, i) => (i === idx ? { ...row, ...patch } : row))
    );
  };

  const removeRow = (idx: number) => {
    setRows((prev) => prev.filter((_, i) => i !== idx));
  };

  const handleConfirmImport = () => {
    if (rows.length === 0) return;
    onImport(rows);
    setRows([]);
    setSourceName("");
    setModeNote("");
    onClose();
  };

  return (
    <EditorialModal
      open={open}
      onClose={onClose}
      title="Upload Syllabus / Date Sheet PDF"
      subtitle="Upload any college circular, exam date sheet, or competitive exam schedule. Gemini extracts dates & exam stress weights into editable preview rows."
      maxWidth="max-w-3xl"
    >
      <div className="space-y-5">
        {/* Dropzone */}
        <div
          onDragOver={(e) => {
            e.preventDefault();
            setDragging(true);
          }}
          onDragLeave={() => setDragging(false)}
          onDrop={handleDrop}
          className={`flex flex-col items-center justify-center rounded-md border border-dashed p-7 text-center transition-colors ${
            dragging
              ? "border-[#E85D2A] bg-[#E85D2A]/10"
              : "border-hairline bg-background"
          }`}
        >
          <FileUp className="h-7 w-7 text-[#E85D2A]" />
          <p className="mt-3 text-sm font-medium text-foreground">
            Drag &amp; drop syllabus, date sheet PDF, PNG, or JPG
          </p>
          <p className="mt-1 text-xs text-muted">
            Works for B.Tech, BCA/MCA, University Semesters, JEE, NEET, GATE, UPSC &amp; more · IST {activeYear}
          </p>

          <input
            ref={fileInputRef}
            type="file"
            accept=".pdf,image/*"
            className="hidden"
            onChange={(e) => {
              const file = e.target.files?.[0];
              if (file) void parseFile(file);
            }}
          />

          <div className="mt-4 flex flex-wrap items-center justify-center gap-2">
            <EditorialButton
              type="button"
              variant="primary"
              size="sm"
              disabled={loading}
              onClick={() => fileInputRef.current?.click()}
            >
              {loading ? (
                <>
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  Extracting dates...
                </>
              ) : (
                "Choose PDF / Image"
              )}
            </EditorialButton>

            <EditorialButton
              type="button"
              variant="outline"
              size="sm"
              disabled={loading}
              onClick={() =>
                void parseFile(
                  undefined,
                  `Academic_DateSheet_${activeYear}.pdf`
                )
              }
            >
              <Sparkles className="h-3.5 w-3.5" />
              Try Sample {activeYear} Date Sheet
            </EditorialButton>
          </div>
        </div>

        {errorNote && (
          <div
            role="alert"
            className="rounded-md border border-[#E85D2A]/45 bg-[#E85D2A]/10 px-3.5 py-2.5 text-xs text-foreground"
          >
            {errorNote}
          </div>
        )}

        {modeNote && (
          <div className="rounded-md border border-hairline bg-surface-subtle px-3.5 py-2.5 font-mono text-[11px] text-muted">
            <span className="font-semibold text-foreground">{sourceName}:</span>{" "}
            {modeNote}
          </div>
        )}

        {/* Editable Preview Table */}
        {rows.length > 0 && (
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <span className="font-mono text-xs uppercase tracking-wider text-muted">
                Extracted Milestones ({rows.length}) — Edit Before Import
              </span>
            </div>

            <div className="space-y-2">
              {rows.map((row, idx) => (
                <div
                  key={idx}
                  className="grid grid-cols-1 gap-2 rounded-md border border-hairline bg-background p-3 sm:grid-cols-12 sm:items-center"
                >
                  <input
                    value={row.title}
                    onChange={(e) => updateRow(idx, { title: e.target.value })}
                    className="rounded border border-hairline bg-surface px-2.5 py-1.5 text-xs text-foreground sm:col-span-4"
                    aria-label="Event title"
                  />
                  <select
                    value={row.event_type}
                    onChange={(e) => {
                      const nextType = e.target.value as EventType;
                      updateRow(idx, {
                        event_type: nextType,
                        stress_weight: getDefaultStressWeight(nextType),
                      });
                    }}
                    className="rounded border border-hairline bg-surface px-2 py-1.5 font-mono text-xs text-foreground sm:col-span-2"
                    aria-label="Event category"
                  >
                    {EVENT_TYPES.map((t) => (
                      <option key={t} value={t}>
                        {t}
                      </option>
                    ))}
                  </select>
                  <input
                    type="date"
                    value={row.start_date}
                    onChange={(e) =>
                      updateRow(idx, { start_date: e.target.value })
                    }
                    className="rounded border border-hairline bg-surface px-2 py-1.5 font-mono text-xs text-foreground sm:col-span-2"
                    aria-label="Start date"
                  />
                  <input
                    type="date"
                    value={row.end_date}
                    onChange={(e) =>
                      updateRow(idx, { end_date: e.target.value })
                    }
                    className="rounded border border-hairline bg-surface px-2 py-1.5 font-mono text-xs text-foreground sm:col-span-2"
                    aria-label="End date"
                  />
                  <div className="flex items-center justify-between gap-2 sm:col-span-2">
                    <select
                      value={row.stress_weight}
                      onChange={(e) =>
                        updateRow(idx, {
                          stress_weight: Number(e.target.value) as StressWeight,
                        })
                      }
                      className="w-full rounded border border-hairline bg-surface px-2 py-1.5 font-mono text-xs text-foreground"
                      aria-label="Stress weight"
                    >
                      {[0, 1, 2, 3, 4, 5].map((w) => (
                        <option key={w} value={w}>
                          S{w}
                        </option>
                      ))}
                    </select>
                    <button
                      type="button"
                      onClick={() => removeRow(idx)}
                      aria-label="Remove extracted row"
                      className="rounded p-1.5 text-muted hover:bg-surface-subtle hover:text-[#D6453A]"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              ))}
            </div>

            <div className="flex items-center justify-end gap-2 border-t border-hairline pt-4">
              <EditorialButton
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setRows([])}
              >
                Clear
              </EditorialButton>
              <EditorialButton
                type="button"
                variant="primary"
                size="sm"
                onClick={handleConfirmImport}
              >
                <CheckCircle2 className="h-3.5 w-3.5" />
                Import {rows.length} Events to Calendar
              </EditorialButton>
            </div>
          </div>
        )}
      </div>
    </EditorialModal>
  );
}
