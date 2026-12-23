"use client";

import React, { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import {
  Bell,
  Calendar,
  Command,
  Download,
  Flame,
  KanbanSquare,
  LayoutDashboard,
  Moon,
  Plus,
  Search,
  Share2,
  Sun,
  Zap,
} from "lucide-react";
import { useAcaFlow } from "@/lib/demo-store";
import { getDefaultStressWeight } from "@/lib/utils";

interface CommandPaletteProps {
  open: boolean;
  onClose: () => void;
}

export function CommandPalette({ open, onClose }: CommandPaletteProps) {
  const router = useRouter();
  const {
    state,
    toggleTheme,
    setReferenceDate,
    setActiveYear,
    addEvent,
    addKanbanTask,
  } = useAcaFlow();

  const [query, setQuery] = useState("");
  const [quickMode, setQuickMode] = useState<"menu" | "event" | "task">("menu");
  const [quickTitle, setQuickTitle] = useState("");
  const [quickDate, setQuickDate] = useState(`${state.activeYear}-04-10`);

  useEffect(() => {
    if (!open) {
      setQuery("");
      setQuickMode("menu");
      setQuickTitle("");
      setQuickDate(`${state.activeYear}-04-10`);
    }
  }, [open, state.activeYear]);

  const actions = useMemo(
    () => [
      {
        id: "nav-dashboard",
        label: "Open Command Dashboard",
        group: "Navigate",
        icon: LayoutDashboard,
        run: () => router.push("/dashboard"),
      },
      {
        id: "nav-calendar",
        label: `Open ${state.activeYear} Academic Calendar`,
        group: "Navigate",
        icon: Calendar,
        run: () => router.push("/calendar"),
      },
      {
        id: "nav-workflow",
        label: "Open Adaptive Resolution Workflow",
        group: "Navigate",
        icon: KanbanSquare,
        run: () => router.push("/workflow"),
      },
      {
        id: "nav-reminders",
        label: "Open Phone Reminders Studio",
        group: "Navigate",
        icon: Bell,
        run: () => router.push("/reminders"),
      },
      {
        id: "nav-share",
        label: "Preview Public Share Page (/c/btech-sem2)",
        group: "Navigate",
        icon: Share2,
        run: () => router.push("/c/btech-sem2"),
      },
      {
        id: "quick-add-event",
        label: `Quick-Add ${state.activeYear} Academic Milestone`,
        group: "Quick Actions",
        icon: Plus,
        stayOpen: true,
        run: () => setQuickMode("event"),
      },
      {
        id: "quick-add-task",
        label: "Quick-Add Kanban Study Task",
        group: "Quick Actions",
        icon: Flame,
        stayOpen: true,
        run: () => setQuickMode("task"),
      },
      {
        id: "sim-exam",
        label: `Simulate Mid-Sem Exam Week (Mar 26, ${state.activeYear})`,
        group: "Exam Engine",
        icon: Zap,
        run: () => setReferenceDate(`${state.activeYear}-03-26`),
      },
      {
        id: "sim-normal",
        label: `Simulate Normal Semester Week (Feb 04, ${state.activeYear})`,
        group: "Exam Engine",
        icon: Zap,
        run: () => setReferenceDate(`${state.activeYear}-02-04`),
      },
      {
        id: "roll-next-year",
        label: `Preview Next-Year Auto-Rollover (${state.activeYear + 1})`,
        group: "Annual Cycle",
        icon: Calendar,
        run: () => setActiveYear(state.activeYear + 1),
      },
      {
        id: "export-ics",
        label: `Download ${state.activeYear} Calendar (.ics)`,
        group: "Export",
        icon: Download,
        run: () => {
          window.location.href = "/api/calendar/export.ics";
        },
      },
      {
        id: "toggle-theme",
        label: `Switch to ${state.theme === "dark" ? "Warm Alabaster Light" : "Obsidian Dark"} Theme`,
        group: "Appearance",
        icon: state.theme === "dark" ? Sun : Moon,
        run: () => toggleTheme(),
      },
    ],
    [
      router,
      setActiveYear,
      setReferenceDate,
      state.activeYear,
      state.theme,
      toggleTheme,
    ]
  );

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return actions;
    return actions.filter(
      (a) =>
        a.label.toLowerCase().includes(q) || a.group.toLowerCase().includes(q)
    );
  }, [actions, query]);

  if (!open) return null;

  const handleQuickCreate = (e: React.FormEvent) => {
    e.preventDefault();
    if (!quickTitle.trim()) return;
    if (quickMode === "event") {
      addEvent({
        title: quickTitle.trim(),
        event_type: "midsem",
        start_date: quickDate,
        end_date: quickDate,
        stress_weight: getDefaultStressWeight("midsem"),
        notes: "Added via Cmd+K Command Palette",
      });
      onClose();
      router.push("/calendar");
    } else if (quickMode === "task") {
      addKanbanTask({
        title: quickTitle.trim(),
        subject: "General",
        column: "this_week",
        due_date: quickDate,
        priority: "high",
        estimated_mins: 45,
      });
      onClose();
      router.push("/workflow");
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center bg-black/70 px-4 pt-[12vh] backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-label="Command Palette"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-xl overflow-hidden rounded-lg border border-hairline bg-surface text-foreground shadow-2xl"
      >
        <div className="flex items-center gap-3 border-b border-hairline px-4 py-3">
          <Search className="h-4 w-4 text-muted" />
          <input
            autoFocus
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              if (quickMode !== "menu") setQuickMode("menu");
            }}
            placeholder="Jump to page, switch academic year, or quick-add..."
            className="w-full bg-transparent text-sm text-foreground placeholder:text-muted focus:outline-none"
          />
          <kbd className="rounded border border-hairline px-1.5 py-0.5 font-mono text-[10px] text-muted">
            ESC
          </kbd>
        </div>

        {quickMode !== "menu" ? (
          <form onSubmit={handleQuickCreate} className="space-y-4 p-4">
            <div className="flex items-center justify-between">
              <span className="font-mono text-xs uppercase tracking-wider text-[#E85D2A]">
                {quickMode === "event"
                  ? "Quick-Add Academic Event"
                  : "Quick-Add Study Task"}
              </span>
              <button
                type="button"
                onClick={() => setQuickMode("menu")}
                className="text-xs text-muted hover:text-foreground"
              >
                Back
              </button>
            </div>
            <input
              autoFocus
              required
              value={quickTitle}
              onChange={(e) => setQuickTitle(e.target.value)}
              placeholder={
                quickMode === "event"
                  ? "e.g., Computer Networks Sessional II"
                  : "e.g., Revise Dijkstra & Bellman-Ford"
              }
              className="w-full rounded-md border border-hairline bg-background px-3 py-2 text-sm text-foreground focus:border-[#E85D2A] focus:outline-none"
            />
            <div className="flex items-center justify-between gap-3">
              <input
                type="date"
                value={quickDate}
                onChange={(e) => setQuickDate(e.target.value)}
                className="rounded-md border border-hairline bg-background px-3 py-1.5 font-mono text-xs text-foreground"
              />
              <button
                type="submit"
                className="rounded-md bg-[#E85D2A] px-4 py-1.5 text-xs font-medium text-white hover:bg-[#d65020]"
              >
                Save &amp; Open
              </button>
            </div>
          </form>
        ) : (
          <div className="max-h-80 overflow-y-auto p-2">
            {filtered.length === 0 ? (
              <div className="py-8 text-center text-xs text-muted">
                No matching commands.
              </div>
            ) : (
              filtered.map((item) => {
                const Icon = item.icon;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => {
                      item.run();
                      if (!item.stayOpen) onClose();
                    }}
                    className="flex w-full items-center justify-between rounded-md px-3 py-2.5 text-left text-sm transition-colors hover:bg-surface-subtle"
                  >
                    <span className="flex items-center gap-3">
                      <Icon className="h-4 w-4 text-muted" />
                      <span>{item.label}</span>
                    </span>
                    <span className="font-mono text-[10px] uppercase tracking-wider text-muted">
                      {item.group}
                    </span>
                  </button>
                );
              })
            )}
          </div>
        )}

        <div className="flex items-center justify-between border-t border-hairline bg-surface-subtle/50 px-4 py-2 font-mono text-[10px] text-muted">
          <span className="flex items-center gap-1.5">
            <Command className="h-3 w-3" /> AcaFlow Command Bar
          </span>
          <span>Asia/Kolkata (IST) · {state.activeYear}</span>
        </div>
      </div>
    </div>
  );
}
