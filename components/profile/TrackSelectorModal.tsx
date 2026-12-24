"use client";

import React, { useState } from "react";
import { Check, GraduationCap } from "lucide-react";
import { ACADEMIC_TRACK_OPTIONS, TRACK_GROUPS } from "@/lib/tracks";
import { EditorialButton, EditorialModal } from "@/components/ui/Primitives";
import { cn } from "@/lib/utils";

interface TrackSelectorModalProps {
  open: boolean;
  onClose: () => void;
  currentTrack: string;
  onSelect: (trackLabel: string, customInstitution?: string) => void;
}

export function TrackSelectorModal({
  open,
  onClose,
  currentTrack,
  onSelect,
}: TrackSelectorModalProps) {
  const [selectedTrack, setSelectedTrack] = useState<string>(
    currentTrack && currentTrack !== "Select your branch or exam"
      ? currentTrack.split(" · ")[0] || "B.Tech CSE"
      : "B.Tech CSE"
  );
  const [customTrack, setCustomTrack] = useState<string>("");
  const [institution, setInstitution] = useState<string>(
    currentTrack.includes(" · ") ? currentTrack.split(" · ")[1] || "" : ""
  );

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    const finalTrack =
      selectedTrack === "Custom" && customTrack.trim()
        ? customTrack.trim()
        : selectedTrack;
    onSelect(finalTrack, institution.trim() || undefined);
    onClose();
  };

  return (
    <EditorialModal
      open={open}
      onClose={onClose}
      title="Select Your Branch or Exam Track"
      subtitle="Personalize your calendar header, AI date-sheet parser, and exam reminders to match your degree or competitive exam."
      maxWidth="max-w-2xl"
    >
      <form onSubmit={handleSave} className="space-y-5">
        {TRACK_GROUPS.map((group) => {
          const items = ACADEMIC_TRACK_OPTIONS.filter((t) => t.group === group);
          return (
            <div key={group} className="space-y-2">
              <div className="font-mono text-[10px] uppercase tracking-widest text-muted">
                {group}
              </div>
              <div className="flex flex-wrap gap-2">
                {items.map((item) => {
                  const active = selectedTrack === item.label;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => setSelectedTrack(item.label)}
                      className={cn(
                        "inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors",
                        active
                          ? "border-[#E85D2A] bg-[#E85D2A]/15 text-[#E85D2A]"
                          : "border-hairline bg-background text-foreground hover:border-foreground/30"
                      )}
                    >
                      {active && <Check className="h-3 w-3" />}
                      <span>{item.label}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          );
        })}

        <div className="grid grid-cols-1 gap-3 border-t border-hairline pt-4 sm:grid-cols-2">
          <div>
            <label className="block font-mono text-[10px] uppercase tracking-wider text-muted">
              Custom Branch / Exam (Optional)
            </label>
            <input
              value={customTrack}
              onChange={(e) => {
                setCustomTrack(e.target.value);
                if (e.target.value.trim()) setSelectedTrack("Custom");
              }}
              placeholder="e.g., B.Arch, CA Final, NDA, CLAT"
              className="mt-1.5 w-full rounded-lg border border-hairline bg-background px-3 py-2 text-xs text-foreground focus:border-[#E85D2A] focus:outline-none"
            />
          </div>
          <div>
            <label className="block font-mono text-[10px] uppercase tracking-wider text-muted">
              College / University / Target (Optional)
            </label>
            <input
              value={institution}
              onChange={(e) => setInstitution(e.target.value)}
              placeholder="e.g., IIT Delhi, VTU, DU, Self-Study"
              className="mt-1.5 w-full rounded-lg border border-hairline bg-background px-3 py-2 text-xs text-foreground focus:border-[#E85D2A] focus:outline-none"
            />
          </div>
        </div>

        <div className="flex items-center justify-between border-t border-hairline pt-4">
          <span className="inline-flex items-center gap-1.5 font-mono text-[11px] text-muted">
            <GraduationCap className="h-3.5 w-3.5 text-[#5AB89F]" />
            Active:{" "}
            <strong className="text-foreground">
              {selectedTrack === "Custom" && customTrack.trim()
                ? customTrack.trim()
                : selectedTrack}
            </strong>
          </span>
          <div className="flex items-center gap-2">
            <EditorialButton
              type="button"
              variant="outline"
              size="sm"
              onClick={onClose}
            >
              Cancel
            </EditorialButton>
            <EditorialButton type="submit" variant="primary" size="sm">
              Save Track
            </EditorialButton>
          </div>
        </div>
      </form>
    </EditorialModal>
  );
}
