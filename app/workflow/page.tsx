"use client";

import React, { useMemo, useState } from "react";
import { motion } from "framer-motion";
import {
  ArrowLeft,
  ArrowRight,
  CalendarClock,
  Check,
  Flame,
  GripVertical,
  Plus,
  RefreshCw,
  ShieldCheck,
  Sparkles,
  Trash2,
} from "lucide-react";
import { useAcaFlow } from "@/lib/demo-store";
import type { KanbanColumnId } from "@/types/acaflow";
import { EditorialButton, EditorialModal } from "@/components/ui/Primitives";
import { addDaysToDateStr, cn, formatShortDate } from "@/lib/utils";

const COLUMNS: Array<{ id: KanbanColumnId; title: string; accent: string }> = [
  { id: "backlog", title: "Backlog", accent: "text-muted" },
  { id: "this_week", title: "This Week", accent: "text-foreground" },
  { id: "in_progress", title: "In Progress", accent: "text-[#E85D2A]" },
  {
    id: "completed",
    title: "Completed",
    accent: "text-[#2F6F5E] dark:text-[#5AB89F]",
  },
];

export default function WorkflowPage() {
  const {
    state,
    stressSnapshot,
    dailyPlans,
    seasonInfo,
    setActiveYear,
    setReferenceDate,
    addKanbanTask,
    moveKanbanTask,
    deleteKanbanTask,
    addResolution,
    deleteResolution,
    recordCheckin,
  } = useAcaFlow();

  const year = state.activeYear;

  const [draggedTaskId, setDraggedTaskId] = useState<string | null>(null);
  const [dragOverColumn, setDragOverColumn] = useState<KanbanColumnId | null>(
    null
  );
  const [pulseResId, setPulseResId] = useState<string | null>(null);

  // Add Task Modal
  const [taskModalOpen, setTaskModalOpen] = useState(false);
  const [taskTitle, setTaskTitle] = useState("");
  const [taskSubject, setTaskSubject] = useState("DSA / Placements");
  const [taskDue, setTaskDue] = useState(`${year}-03-28`);
  const [taskPriority, setTaskPriority] = useState<"low" | "medium" | "high">(
    "high"
  );
  const [taskMins, setTaskMins] = useState(45);

  // Add Resolution Modal
  const [resModalOpen, setResModalOpen] = useState(false);
  const [resTitle, setResTitle] = useState("");
  const [resCategory, setResCategory] = useState("Placements");
  const [resNormal, setResNormal] = useState(60);
  const [resMaint, setResMaint] = useState(15);

  const handleAddTask = (e: React.FormEvent) => {
    e.preventDefault();
    if (!taskTitle.trim()) return;
    addKanbanTask({
      title: taskTitle.trim(),
      subject: taskSubject.trim() || "General",
      column: "this_week",
      due_date: taskDue,
      priority: taskPriority,
      estimated_mins: Number(taskMins) || 30,
    });
    setTaskTitle("");
    setTaskModalOpen(false);
  };

  const handleAddResolution = (e: React.FormEvent) => {
    e.preventDefault();
    if (!resTitle.trim()) return;
    addResolution({
      title: resTitle.trim(),
      category: resCategory.trim() || "Focus",
      normal_target_mins: Number(resNormal) || 45,
      maintenance_target_mins: Math.min(
        Number(resMaint) || 15,
        Number(resNormal) || 45
      ),
    });
    setResTitle("");
    setResModalOpen(false);
  };

  const handleQuickCheckin = (resolutionId: string) => {
    recordCheckin(resolutionId, "done");
    setPulseResId(resolutionId);
    setTimeout(() => setPulseResId(null), 650);
  };

  // 14-day consistency strip ending on referenceDate
  const consistencyDays = useMemo(() => {
    const days: Array<{
      date: string;
      doneCount: number;
      mode: "normal" | "maintenance";
    }> = [];
    for (let offset = -13; offset <= 0; offset++) {
      const d = addDaysToDateStr(state.referenceDate, offset);
      const logs = state.checkinLogs.filter(
        (c) => c.log_date === d && c.status === "done"
      );
      const syntheticDone =
        logs.length > 0
          ? logs.length
          : offset < -3
            ? Math.abs(offset) % 3 === 0
              ? 1
              : 2
            : 0;
      const hasMaint =
        logs.some((l) => l.applied_mode === "maintenance") ||
        (offset >= -1 && stressSnapshot.mode === "maintenance");
      days.push({
        date: d,
        doneCount: syntheticDone,
        mode: hasMaint ? "maintenance" : "normal",
      });
    }
    return days;
  }, [state.checkinLogs, state.referenceDate, stressSnapshot.mode]);

  return (
    <div className="mx-auto max-w-[1380px] px-4 py-8 sm:px-6 lg:px-8">
      {/* Header */}
      <div className="flex flex-col justify-between gap-5 border-b border-hairline pb-6 lg:flex-row lg:items-end">
        <div>
          <div className="font-mono text-[11px] uppercase tracking-widest text-muted">
            Adaptive Resolution Workflow · Dual-Target Habits &amp; Study Kanban
          </div>
          <h1 className="mt-2 font-serif text-4xl text-foreground sm:text-5xl">
            Protect streaks. Ship syllabus.
          </h1>
          <p className="mt-2 text-xs text-muted">
            Drag tasks across lanes or use accessible arrow controls. Your
            resolutions auto-scale during exam crunch and auto-renew every Jan–Mar.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <EditorialButton
            variant="primary"
            size="sm"
            onClick={() => setResModalOpen(true)}
          >
            <Plus className="h-3.5 w-3.5" />
            {seasonInfo.isNewYearResolutionWindow
              ? `New ${year} Resolution`
              : "New Resolution"}
          </EditorialButton>
          <EditorialButton
            variant="outline"
            size="sm"
            onClick={() => {
              setTaskDue(`${year}-03-28`);
              setTaskModalOpen(true);
            }}
          >
            <Plus className="h-3.5 w-3.5" />
            Add Study Task
          </EditorialButton>
        </div>
      </div>

      {/* Automatic Annual Resolution Season Banner (Auto-triggers Jan–Mar every year) */}
      <div
        className={cn(
          "mt-6 rounded-md border p-4 sm:p-5",
          seasonInfo.isNewYearResolutionWindow
            ? "border-[#E85D2A]/40 bg-[#E85D2A]/8"
            : "border-hairline bg-surface"
        )}
      >
        <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-center">
          <div className="max-w-2xl">
            <div className="flex flex-wrap items-center gap-2 font-mono text-[10px] uppercase tracking-widest">
              <span
                className={cn(
                  "inline-flex items-center gap-1.5 font-semibold",
                  seasonInfo.isNewYearResolutionWindow
                    ? "text-[#E85D2A]"
                    : "text-[#2F6F5E] dark:text-[#5AB89F]"
                )}
              >
                {seasonInfo.isNewYearResolutionWindow ? (
                  <Sparkles className="h-3.5 w-3.5" />
                ) : (
                  <CalendarClock className="h-3.5 w-3.5" />
                )}
                AUTO-ANNUAL CYCLE · {seasonInfo.windowMonthsLabel.toUpperCase()}{" "}
                {year}
              </span>
              <span className="text-muted">·</span>
              <span className="text-muted">Zero manual yearly updates</span>
            </div>
            <h2 className="mt-1.5 font-serif text-2xl text-foreground">
              {seasonInfo.bannerTitle}
            </h2>
            <p className="mt-1 text-xs leading-relaxed text-muted">
              {seasonInfo.bannerDescription}
            </p>
          </div>

          {/* Interactive Season & Next-Year Auto-Rollover Previewer */}
          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={() => setReferenceDate(`${year}-01-18`)}
              className={cn(
                "rounded border px-2.5 py-1.5 font-mono text-[11px] transition-colors",
                seasonInfo.phase === "new_year_launch"
                  ? "border-[#E85D2A] bg-[#E85D2A] text-white"
                  : "border-hairline bg-background text-muted hover:text-foreground"
              )}
            >
              Jan–Mar Launch
            </button>
            <button
              type="button"
              onClick={() => setReferenceDate(`${year}-06-15`)}
              className={cn(
                "rounded border px-2.5 py-1.5 font-mono text-[11px] transition-colors",
                seasonInfo.phase === "semester_core"
                  ? "border-[#2F6F5E] bg-[#2F6F5E] text-white"
                  : "border-hairline bg-background text-muted hover:text-foreground"
              )}
            >
              Apr–Sep Continuity
            </button>
            <button
              type="button"
              onClick={() => setReferenceDate(`${year}-11-12`)}
              className={cn(
                "rounded border px-2.5 py-1.5 font-mono text-[11px] transition-colors",
                seasonInfo.phase === "year_end_rollover"
                  ? "border-foreground bg-foreground text-background"
                  : "border-hairline bg-background text-muted hover:text-foreground"
              )}
            >
              Oct–Dec Prep
            </button>
            <button
              type="button"
              onClick={() => setActiveYear(year + 1)}
              className="inline-flex items-center gap-1 rounded border border-hairline bg-surface-subtle px-2.5 py-1.5 font-mono text-[11px] text-foreground transition-colors hover:border-[#E85D2A]"
              title="Preview how AcaFlow automatically rolls over to next year"
            >
              <RefreshCw className="h-3 w-3" />
              Roll to {year + 1}
            </button>
          </div>
        </div>
      </div>

      {/* SECTION 1: Dual-Target Resolutions Panel */}
      <section className="mt-7">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2.5">
            <h2 className="font-serif text-3xl text-foreground">
              {seasonInfo.panelHeading}
            </h2>
            <span
              className={cn(
                "rounded-sm border px-2 py-0.5 font-mono text-[10px] uppercase tracking-wider",
                stressSnapshot.mode === "maintenance"
                  ? "border-[#E85D2A]/40 bg-[#E85D2A]/10 text-[#E85D2A]"
                  : "border-[#2F6F5E]/40 bg-[#2F6F5E]/10 text-[#2F6F5E] dark:text-[#5AB89F]"
              )}
            >
              {stressSnapshot.mode === "maintenance"
                ? "Maintenance Floor Active"
                : "Normal Targets Active"}
            </span>
          </div>

          <div className="flex items-center gap-1.5 font-mono text-[11px] text-muted">
            <ShieldCheck className="h-3.5 w-3.5 text-[#2F6F5E] dark:text-[#5AB89F]" />
            <span>Dual targets: normal_target_mins / maintenance_target_mins</span>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {dailyPlans.map((plan) => {
            const res = plan.resolution;
            const todayDone = state.checkinLogs.some(
              (c) =>
                c.resolution_id === res.id &&
                c.log_date === state.referenceDate &&
                c.status === "done"
            );
            const isPulsing = pulseResId === res.id;

            return (
              <div
                key={res.id}
                className="flex flex-col justify-between rounded-md border border-hairline bg-surface p-5"
              >
                <div>
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <span className="font-mono text-[10px] uppercase tracking-widest text-muted">
                        {res.category}
                      </span>
                      <h3 className="mt-1 text-base font-semibold text-foreground">
                        {res.title}
                      </h3>
                    </div>

                    <button
                      type="button"
                      onClick={() => deleteResolution(res.id)}
                      aria-label={`Delete ${res.title}`}
                      className="rounded p-1.5 text-muted hover:bg-surface-subtle hover:text-[#D6453A]"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>

                  {/* Dual Target Readout */}
                  <div className="mt-4 grid grid-cols-3 gap-2">
                    <div className="min-w-0 rounded border border-hairline bg-background p-2 sm:p-2.5">
                      <div className="truncate font-mono text-[9px] uppercase text-muted">
                        Normal
                      </div>
                      <div className="mt-0.5 font-mono text-sm font-semibold text-foreground">
                        {res.normal_target_mins} min
                      </div>
                    </div>
                    <div
                      className={cn(
                        "min-w-0 rounded border p-2 sm:p-2.5",
                        plan.appliedMode === "maintenance"
                          ? "border-[#E85D2A]/50 bg-[#E85D2A]/10"
                          : "border-hairline bg-background"
                      )}
                    >
                      <div className="truncate font-mono text-[9px] uppercase text-muted">
                        Maint. Floor
                      </div>
                      <div className="mt-0.5 font-mono text-sm font-semibold text-[#E85D2A]">
                        {res.maintenance_target_mins} min
                      </div>
                    </div>
                    <div className="min-w-0 rounded border border-hairline bg-background p-2 sm:p-2.5">
                      <div className="truncate font-mono text-[9px] uppercase text-muted">
                        Streak
                      </div>
                      <div className="mt-0.5 flex items-center gap-1 font-mono text-sm font-semibold text-foreground">
                        <motion.span
                          animate={
                            isPulsing
                              ? { scale: [1, 1.45, 1], rotate: [0, -12, 12, 0] }
                              : {}
                          }
                          transition={{ duration: 0.45 }}
                          className="inline-flex shrink-0"
                        >
                          <Flame className="h-3.5 w-3.5 text-[#E85D2A]" />
                        </motion.span>
                        <span className="truncate">
                          {res.current_streak}d/{res.longest_streak}d
                        </span>
                      </div>
                    </div>
                  </div>
                </div>

                <div className="mt-4 flex items-center justify-between gap-3 border-t border-hairline pt-4">
                  <div className="font-mono text-[11px] text-muted">
                    Today&apos;s applied goal:{" "}
                    <strong className="text-foreground">
                      {plan.targetMins}m
                    </strong>
                  </div>
                  <EditorialButton
                    size="sm"
                    variant={todayDone ? "sage" : "primary"}
                    onClick={() => handleQuickCheckin(res.id)}
                  >
                    {todayDone ? (
                      <>
                        <Check className="h-3.5 w-3.5" />
                        Checked In Today
                      </>
                    ) : (
                      <>
                        <Flame className="h-3.5 w-3.5" />
                        +1 Check-in ({plan.targetMins}m)
                      </>
                    )}
                  </EditorialButton>
                </div>
              </div>
            );
          })}
        </div>

        {/* 14-Day Consistency Strip */}
        <div className="mt-4 rounded-md border border-hairline bg-surface p-4">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <span className="font-mono text-[10px] uppercase tracking-widest text-muted">
              14-Day Consistency Strip (ending{" "}
              {formatShortDate(state.referenceDate)}, {year})
            </span>
            <div className="flex items-center gap-3 font-mono text-[10px] text-muted">
              <span className="flex items-center gap-1">
                <span className="h-2.5 w-2.5 rounded-[2px] bg-[#2F6F5E]" />
                Normal Check-in
              </span>
              <span className="flex items-center gap-1">
                <span className="h-2.5 w-2.5 rounded-[2px] bg-[#E85D2A]" />
                Maintenance Shield
              </span>
            </div>
          </div>
          <div className="grid grid-cols-7 gap-1.5 sm:grid-cols-[repeat(14,minmax(0,1fr))]">
            {consistencyDays.map((item) => (
              <div
                key={item.date}
                title={`${item.date}: ${item.doneCount} completed (${item.mode})`}
                className={cn(
                  "flex flex-col items-center justify-center rounded border py-2 font-mono text-[10px]",
                  item.doneCount > 0
                    ? item.mode === "maintenance"
                      ? "border-[#E85D2A]/50 bg-[#E85D2A]/18 text-foreground"
                      : "border-[#2F6F5E]/50 bg-[#2F6F5E]/18 text-foreground"
                    : "border-hairline bg-background text-muted"
                )}
              >
                <span>{item.date.slice(8)}</span>
                <span className="text-[9px] opacity-70">
                  {item.doneCount > 0 ? "✓" : "·"}
                </span>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* SECTION 2: 4-Column Drag-and-Drop Kanban Board */}
      <section className="mt-10">
        <div className="mb-4 flex items-center justify-between">
          <div>
            <h2 className="font-serif text-3xl text-foreground">
              Semester Execution Kanban
            </h2>
            <p className="text-xs text-muted">
              Drag cards between columns or use the left/right move buttons for
              keyboard &amp; touch precision.
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-4">
          {COLUMNS.map((col, colIdx) => {
            const colTasks = state.kanbanTasks.filter(
              (t) => t.column === col.id
            );
            const isOver = dragOverColumn === col.id;

            return (
              <div
                key={col.id}
                onDragOver={(e) => {
                  e.preventDefault();
                  setDragOverColumn(col.id);
                }}
                onDragLeave={() => setDragOverColumn(null)}
                onDrop={(e) => {
                  e.preventDefault();
                  setDragOverColumn(null);
                  const id =
                    e.dataTransfer.getData("text/plain") || draggedTaskId;
                  if (id) moveKanbanTask(id, col.id);
                  setDraggedTaskId(null);
                }}
                className={cn(
                  "flex min-h-[360px] flex-col rounded-md border bg-surface transition-colors",
                  isOver ? "border-[#E85D2A]" : "border-hairline"
                )}
              >
                <div className="flex items-center justify-between border-b border-hairline px-4 py-3">
                  <span
                    className={cn(
                      "font-mono text-xs font-semibold uppercase tracking-wider",
                      col.accent
                    )}
                  >
                    {col.title}
                  </span>
                  <span className="rounded border border-hairline bg-background px-1.5 py-0.5 font-mono text-[10px] text-muted">
                    {colTasks.length}
                  </span>
                </div>

                <div className="flex flex-1 flex-col gap-2.5 p-3">
                  {colTasks.length === 0 ? (
                    <div className="flex flex-1 items-center justify-center rounded border border-dashed border-hairline p-4 text-center font-mono text-[11px] text-muted">
                      Drop task here
                    </div>
                  ) : (
                    colTasks.map((task) => {
                      const prevCol = COLUMNS[colIdx - 1];
                      const nextCol = COLUMNS[colIdx + 1];
                      return (
                        <div
                          key={task.id}
                          draggable
                          onDragStart={(e) => {
                            setDraggedTaskId(task.id);
                            e.dataTransfer.setData("text/plain", task.id);
                          }}
                          onDragEnd={() => {
                            setDraggedTaskId(null);
                            setDragOverColumn(null);
                          }}
                          className="group cursor-grab rounded-md border border-hairline bg-background p-3.5 active:cursor-grabbing"
                        >
                          <div className="flex items-start justify-between gap-2">
                            <span className="rounded-sm border border-hairline bg-surface px-1.5 py-0.5 font-mono text-[10px] text-muted">
                              {task.subject}
                            </span>
                            <div className="flex items-center gap-1">
                              <GripVertical className="h-3.5 w-3.5 text-muted/60" />
                              <button
                                type="button"
                                onClick={() => deleteKanbanTask(task.id)}
                                aria-label={`Delete ${task.title}`}
                                className="text-muted hover:text-[#D6453A]"
                              >
                                <Trash2 className="h-3 w-3" />
                              </button>
                            </div>
                          </div>

                          <p className="mt-2 text-sm font-medium leading-snug text-foreground">
                            {task.title}
                          </p>

                          <div className="mt-3 flex items-center justify-between font-mono text-[10px] text-muted">
                            <span>Due {formatShortDate(task.due_date)}</span>
                            <span>
                              {task.estimated_mins}m ·{" "}
                              <span
                                className={
                                  task.priority === "high"
                                    ? "text-[#E85D2A]"
                                    : "text-muted"
                                }
                              >
                                {task.priority.toUpperCase()}
                              </span>
                            </span>
                          </div>

                          <div className="mt-3 flex items-center justify-between border-t border-hairline pt-2">
                            {prevCol ? (
                              <button
                                type="button"
                                onClick={() =>
                                  moveKanbanTask(task.id, prevCol.id)
                                }
                                aria-label={`Move ${task.title} to ${prevCol.title}`}
                                className="inline-flex items-center gap-1 font-mono text-[10px] text-muted hover:text-foreground"
                              >
                                <ArrowLeft className="h-3 w-3" />
                                {prevCol.title}
                              </button>
                            ) : (
                              <span />
                            )}
                            {nextCol ? (
                              <button
                                type="button"
                                onClick={() =>
                                  moveKanbanTask(task.id, nextCol.id)
                                }
                                aria-label={`Move ${task.title} to ${nextCol.title}`}
                                className="inline-flex items-center gap-1 font-mono text-[10px] text-muted hover:text-[#E85D2A]"
                              >
                                {nextCol.title}
                                <ArrowRight className="h-3 w-3" />
                              </button>
                            ) : (
                              <span className="font-mono text-[10px] text-[#2F6F5E] dark:text-[#5AB89F]">
                                Done ✓
                              </span>
                            )}
                          </div>
                        </div>
                      );
                    })
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* Modal: Add Dual-Target Resolution */}
      <EditorialModal
        open={resModalOpen}
        onClose={() => setResModalOpen(false)}
        title={
          seasonInfo.isNewYearResolutionWindow
            ? `Create New ${year} Resolution`
            : "Create Dual-Target Resolution"
        }
        subtitle="Set both your full semester daily target and your lighter exam-week maintenance floor. Automatically carries across annual cycles."
        maxWidth="max-w-lg"
      >
        <form onSubmit={handleAddResolution} className="space-y-4">
          <div>
            <label className="block font-mono text-[11px] uppercase tracking-wider text-muted">
              Resolution Title
            </label>
            <input
              required
              value={resTitle}
              onChange={(e) => setResTitle(e.target.value)}
              placeholder="e.g., Daily System Design & Backend Notes"
              className="mt-1.5 w-full rounded-md border border-hairline bg-background px-3 py-2 text-sm text-foreground"
            />
          </div>
          <div>
            <label className="block font-mono text-[11px] uppercase tracking-wider text-muted">
              Category
            </label>
            <input
              value={resCategory}
              onChange={(e) => setResCategory(e.target.value)}
              placeholder="Placements, GATE, Health, Engineering"
              className="mt-1.5 w-full rounded-md border border-hairline bg-background px-3 py-2 text-sm text-foreground"
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block font-mono text-[11px] uppercase tracking-wider text-muted">
                Normal Target (mins)
              </label>
              <input
                type="number"
                min={5}
                max={300}
                value={resNormal}
                onChange={(e) => setResNormal(Number(e.target.value))}
                className="mt-1.5 w-full rounded-md border border-hairline bg-background px-3 py-2 font-mono text-sm text-foreground"
              />
            </div>
            <div>
              <label className="block font-mono text-[11px] uppercase tracking-wider text-muted">
                Maintenance Floor (mins)
              </label>
              <input
                type="number"
                min={5}
                max={resNormal}
                value={resMaint}
                onChange={(e) => setResMaint(Number(e.target.value))}
                className="mt-1.5 w-full rounded-md border border-hairline bg-background px-3 py-2 font-mono text-sm text-foreground"
              />
            </div>
          </div>
          <div className="flex justify-end gap-2 border-t border-hairline pt-4">
            <EditorialButton
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setResModalOpen(false)}
            >
              Cancel
            </EditorialButton>
            <EditorialButton type="submit" variant="primary" size="sm">
              Add Resolution
            </EditorialButton>
          </div>
        </form>
      </EditorialModal>

      {/* Modal: Add Kanban Task */}
      <EditorialModal
        open={taskModalOpen}
        onClose={() => setTaskModalOpen(false)}
        title="Add Study Task"
        maxWidth="max-w-lg"
      >
        <form onSubmit={handleAddTask} className="space-y-4">
          <div>
            <label className="block font-mono text-[11px] uppercase tracking-wider text-muted">
              Task Description
            </label>
            <input
              required
              value={taskTitle}
              onChange={(e) => setTaskTitle(e.target.value)}
              placeholder="e.g., Practice 10 SQL Window Function problems"
              className="mt-1.5 w-full rounded-md border border-hairline bg-background px-3 py-2 text-sm text-foreground"
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block font-mono text-[11px] uppercase tracking-wider text-muted">
                Subject / Tag
              </label>
              <input
                value={taskSubject}
                onChange={(e) => setTaskSubject(e.target.value)}
                className="mt-1.5 w-full rounded-md border border-hairline bg-background px-3 py-2 text-sm text-foreground"
              />
            </div>
            <div>
              <label className="block font-mono text-[11px] uppercase tracking-wider text-muted">
                Due Date
              </label>
              <input
                type="date"
                value={taskDue}
                onChange={(e) => setTaskDue(e.target.value)}
                className="mt-1.5 w-full rounded-md border border-hairline bg-background px-3 py-2 font-mono text-xs text-foreground"
              />
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block font-mono text-[11px] uppercase tracking-wider text-muted">
                Priority
              </label>
              <select
                value={taskPriority}
                onChange={(e) =>
                  setTaskPriority(e.target.value as "low" | "medium" | "high")
                }
                className="mt-1.5 w-full rounded-md border border-hairline bg-background px-3 py-2 text-sm text-foreground"
              >
                <option value="high">High</option>
                <option value="medium">Medium</option>
                <option value="low">Low</option>
              </select>
            </div>
            <div>
              <label className="block font-mono text-[11px] uppercase tracking-wider text-muted">
                Est. Minutes
              </label>
              <input
                type="number"
                min={10}
                max={300}
                value={taskMins}
                onChange={(e) => setTaskMins(Number(e.target.value))}
                className="mt-1.5 w-full rounded-md border border-hairline bg-background px-3 py-2 font-mono text-sm text-foreground"
              />
            </div>
          </div>
          <div className="flex justify-end gap-2 border-t border-hairline pt-4">
            <EditorialButton
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setTaskModalOpen(false)}
            >
              Cancel
            </EditorialButton>
            <EditorialButton type="submit" variant="primary" size="sm">
              Add to This Week
            </EditorialButton>
          </div>
        </form>
      </EditorialModal>
    </div>
  );
}
