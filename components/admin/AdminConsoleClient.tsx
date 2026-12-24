"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  ArrowUpRight,
  Bell,
  CalendarPlus,
  CheckCircle2,
  Edit3,
  Loader2,
  Play,
  RefreshCw,
  Search,
  Send,
  Shield,
  Trash2,
  Unlink,
  Users,
} from "lucide-react";
import { EditorialButton, EventTypePill, StressBadge } from "@/components/ui/Primitives";
import type { EventType, StressWeight } from "@/types/acaflow";
import { cn, formatShortDate, getDefaultStressWeight } from "@/lib/utils";

interface DirectoryEntry {
  id: string;
  email: string;
  fullName: string;
  role: "student" | "admin";
  telegramChatId: string | null;
  telegramLinked: boolean;
  channel: string;
  morningTime: string;
  checkinTime: string;
  createdAt: string;
}

interface GlobalEventEntry {
  id: string;
  calendar_id: string;
  title: string;
  event_type: EventType;
  start_date: string;
  end_date: string;
  stress_weight: StressWeight;
}

interface NotificationEntry {
  id: string;
  user_id: string;
  channel: string;
  slot_key: string;
  external_message_id: string | null;
  status: string;
  sent_at: string;
}

interface OverviewResponse {
  ok: boolean;
  error?: string;
  metrics: {
    totalProfiles: number;
    telegramLinkedCount: number;
    activeRemindersCount: number;
    recentCronRunsCount: number;
    publicCalendars: number;
    totalCalendars: number;
    activeResolutions: number;
  };
  endpoints: {
    telegramBotUsername: string;
    telegramWebhookUrl: string;
    cronDispatchUrl: string;
    telegramBotConfigured: boolean;
    cronSecretConfigured: boolean;
    geminiConfigured: boolean;
    geminiModel: string;
  };
  directory: DirectoryEntry[];
  globalEvents: GlobalEventEntry[];
  recentNotifications: NotificationEntry[];
}

export function AdminConsoleClient({
  adminId,
  adminEmail,
  adminName,
}: {
  adminId: string;
  adminEmail: string;
  adminName: string;
}) {
  const [data, setData] = useState<OverviewResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  // User Management state
  const [userSearch, setUserSearch] = useState("");
  const [busyUserId, setBusyUserId] = useState<string | null>(null);

  // Global Events state
  const [editingEventId, setEditingEventId] = useState<string | null>(null);
  const [evtTitle, setEvtTitle] = useState("");
  const [evtType, setEvtType] = useState<EventType>("exam");
  const [evtStart, setEvtStart] = useState("2027-02-07");
  const [evtEnd, setEvtEnd] = useState("2027-02-07");
  const [evtStress, setEvtStress] = useState<StressWeight>(5);
  const [evtSaving, setEvtSaving] = useState(false);

  // Telegram Broadcast state
  const [broadcastText, setBroadcastText] = useState("");
  const [broadcastTarget, setBroadcastTarget] = useState<"all" | "self">("all");
  const [broadcasting, setBroadcasting] = useState(false);

  // Cron Dispatch state
  const [cronRunning, setCronRunning] = useState(false);
  const [cronJson, setCronJson] = useState<string>("");

  // Logs filter
  const [logFilter, setLogFilter] = useState<"all" | "sent" | "failed" | "broadcast">("all");

  const flashNotice = (msg: string) => {
    setNotice(msg);
    setTimeout(() => setNotice(null), 4000);
  };

  const loadOverview = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/admin/overview", { cache: "no-store" });
      const json = (await res.json()) as OverviewResponse;
      if (!res.ok || !json.ok) {
        setError(json.error || `Failed to load overview (HTTP ${res.status})`);
        return;
      }
      setData(json);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Network error");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadOverview();
  }, [loadOverview]);

  const filteredDirectory = useMemo(() => {
    if (!data) return [];
    const q = userSearch.trim().toLowerCase();
    if (!q) return data.directory;
    return data.directory.filter(
      (u) =>
        u.fullName.toLowerCase().includes(q) ||
        u.email.toLowerCase().includes(q) ||
        u.role.toLowerCase().includes(q)
    );
  }, [data, userSearch]);

  const filteredLogs = useMemo(() => {
    if (!data) return [];
    return data.recentNotifications.filter((log) => {
      if (logFilter === "all") return true;
      if (logFilter === "broadcast") return log.slot_key.startsWith("broadcast:");
      return log.status === logFilter;
    });
  }, [data, logFilter]);

  const handleRoleToggle = async (entry: DirectoryEntry) => {
    const nextRole = entry.role === "admin" ? "student" : "admin";
    setBusyUserId(entry.id);
    setError(null);
    try {
      const res = await fetch("/api/admin/users/role", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ userId: entry.id, role: nextRole }),
      });
      const json = (await res.json()) as { ok?: boolean; error?: string };
      if (!res.ok || !json.ok) {
        setError(json.error || "Role update failed");
        return;
      }
      flashNotice(`Updated ${entry.email} to ${nextRole}.`);
      await loadOverview();
    } finally {
      setBusyUserId(null);
    }
  };

  const handleUnlinkTelegram = async (entry: DirectoryEntry) => {
    setBusyUserId(entry.id);
    setError(null);
    try {
      const res = await fetch("/api/admin/users/unlink-telegram", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ userId: entry.id }),
      });
      const json = (await res.json()) as { ok?: boolean; error?: string };
      if (!res.ok || !json.ok) {
        setError(json.error || "Unlink failed");
        return;
      }
      flashNotice(`Unlinked Telegram for ${entry.email}.`);
      await loadOverview();
    } finally {
      setBusyUserId(null);
    }
  };

  const resetEventForm = () => {
    setEditingEventId(null);
    setEvtTitle("");
    setEvtType("exam");
    setEvtStart("2027-02-07");
    setEvtEnd("2027-02-07");
    setEvtStress(5);
  };

  const handleSaveGlobalEvent = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!evtTitle.trim()) return;
    setEvtSaving(true);
    setError(null);
    try {
      const safeEnd = evtEnd >= evtStart ? evtEnd : evtStart;
      const res = await fetch("/api/admin/global-events", {
        method: editingEventId ? "PATCH" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...(editingEventId ? { id: editingEventId } : {}),
          title: evtTitle.trim(),
          event_type: evtType,
          start_date: evtStart,
          end_date: safeEnd,
          stress_weight: evtStress,
        }),
      });
      const json = (await res.json()) as { ok?: boolean; error?: string };
      if (!res.ok || !json.ok) {
        setError(json.error || "Failed to save global event.");
        return;
      }
      flashNotice(
        editingEventId ? "Global event updated." : "Global event published."
      );
      resetEventForm();
      await loadOverview();
    } finally {
      setEvtSaving(false);
    }
  };

  const handleDeleteGlobalEvent = async (id: string) => {
    setError(null);
    const res = await fetch(
      `/api/admin/global-events?id=${encodeURIComponent(id)}`,
      { method: "DELETE" }
    );
    const json = (await res.json()) as { ok?: boolean; error?: string };
    if (!res.ok || !json.ok) {
      setError(json.error || "Delete failed");
      return;
    }
    flashNotice("Global event deleted.");
    await loadOverview();
  };

  const handleBroadcast = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!broadcastText.trim()) return;
    setBroadcasting(true);
    setError(null);
    try {
      const res = await fetch("/api/admin/telegram-broadcast", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          message: broadcastText.trim(),
          target: broadcastTarget,
        }),
      });
      const json = (await res.json()) as {
        ok?: boolean;
        totalTargets?: number;
        sentCount?: number;
        failedCount?: number;
        error?: string;
      };
      if (!res.ok || !json.ok) {
        setError(json.error || "Broadcast failed.");
        return;
      }
      flashNotice(
        `Broadcast delivered: ${json.sentCount ?? 0}/${json.totalTargets ?? 0} sent (${json.failedCount ?? 0} failed).`
      );
      setBroadcastText("");
      await loadOverview();
    } finally {
      setBroadcasting(false);
    }
  };

  const handleCronTrigger = async (dryRun: boolean) => {
    setCronRunning(true);
    setError(null);
    try {
      const res = await fetch("/api/admin/cron-trigger", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ dryRun }),
      });
      const json = await res.json();
      setCronJson(JSON.stringify(json, null, 2));
      if (!dryRun) await loadOverview();
    } catch (err) {
      setCronJson(
        JSON.stringify(
          { ok: false, error: err instanceof Error ? err.message : "Failed" },
          null,
          2
        )
      );
    } finally {
      setCronRunning(false);
    }
  };

  return (
    <div className="mx-auto max-w-[1320px] px-4 py-10 sm:px-6 lg:px-8">
      {/* Header */}
      <div className="flex flex-col justify-between gap-5 border-b border-hairline pb-6 sm:flex-row sm:items-end">
        <div>
          <div className="flex items-center gap-2 font-mono text-[10px] uppercase tracking-widest text-[#E85D2A]">
            <Shield className="h-3.5 w-3.5" />
            OPERATIONS CONSOLE · VERIFIED SESSION
          </div>
          <h1 className="mt-2 font-serif text-4xl text-foreground sm:text-5xl">
            {adminName}
          </h1>
          <p className="mt-1 font-mono text-xs text-muted">{adminEmail}</p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <EditorialButton
            variant="outline"
            size="sm"
            onClick={() => void loadOverview()}
            disabled={loading}
          >
            <RefreshCw
              className={cn("h-3.5 w-3.5", loading && "animate-spin")}
            />
            Refresh
          </EditorialButton>
          <Link href="/dashboard">
            <EditorialButton variant="secondary" size="sm">
              Student Dashboard
              <ArrowUpRight className="h-3.5 w-3.5" />
            </EditorialButton>
          </Link>
        </div>
      </div>

      {error && (
        <div className="mt-5 rounded-xl border border-[#D6453A]/40 bg-[#D6453A]/10 px-4 py-3 text-xs text-foreground">
          {error}
        </div>
      )}

      {notice && (
        <div className="mt-5 rounded-xl border border-[#2F6F5E]/40 bg-[#2F6F5E]/10 px-4 py-3 font-mono text-xs text-foreground">
          {notice}
        </div>
      )}

      {loading && !data ? (
        <div className="flex items-center justify-center gap-2 py-20 font-mono text-xs text-muted">
          <Loader2 className="h-4 w-4 animate-spin text-[#E85D2A]" />
          Loading Supabase telemetry...
        </div>
      ) : data ? (
        <div className="space-y-10">
          {/* 1. Overview KPI Strip */}
          <div className="grid grid-cols-2 divide-x divide-hairline border-b border-hairline py-6 sm:grid-cols-4">
            <div className="pr-4">
              <div className="font-mono text-3xl font-semibold tabular-mono text-foreground">
                {data.metrics.totalProfiles}
              </div>
              <div className="mt-1 font-mono text-[10px] uppercase tracking-wider text-muted">
                Total Users
              </div>
            </div>
            <div className="px-4">
              <div className="font-mono text-3xl font-semibold tabular-mono text-[#5AB89F]">
                {data.metrics.telegramLinkedCount}
              </div>
              <div className="mt-1 font-mono text-[10px] uppercase tracking-wider text-muted">
                Telegram Linked
              </div>
            </div>
            <div className="px-4">
              <div className="font-mono text-3xl font-semibold tabular-mono text-foreground">
                {data.metrics.activeRemindersCount}
              </div>
              <div className="mt-1 font-mono text-[10px] uppercase tracking-wider text-muted">
                Active Reminders
              </div>
            </div>
            <div className="pl-4">
              <div className="font-mono text-3xl font-semibold tabular-mono text-[#E85D2A]">
                {data.metrics.recentCronRunsCount}
              </div>
              <div className="mt-1 font-mono text-[10px] uppercase tracking-wider text-muted">
                Recent Cron Runs
              </div>
            </div>
          </div>

          {/* 2. Bot Broadcast & Cron Dispatch Controls */}
          <section className="grid grid-cols-1 gap-6 lg:grid-cols-12">
            {/* Telegram Broadcast */}
            <form
              onSubmit={handleBroadcast}
              className="rounded-xl border border-hairline bg-surface p-5 lg:col-span-6"
            >
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2 font-mono text-[11px] uppercase tracking-widest text-[#E85D2A]">
                  <Send className="h-3.5 w-3.5" />
                  Telegram Broadcast (@{data.endpoints.telegramBotUsername})
                </div>
                <select
                  value={broadcastTarget}
                  onChange={(e) =>
                    setBroadcastTarget(e.target.value as "all" | "self")
                  }
                  className="rounded border border-hairline bg-background px-2 py-1 font-mono text-[11px] text-foreground"
                >
                  <option value="all">
                    All Linked ({data.metrics.telegramLinkedCount})
                  </option>
                  <option value="self">Test to My Chat Only</option>
                </select>
              </div>
              <textarea
                rows={3}
                required
                value={broadcastText}
                onChange={(e) => setBroadcastText(e.target.value)}
                placeholder="Write a global exam alert or release announcement..."
                className="mt-3 w-full rounded-lg border border-hairline bg-background px-3 py-2 text-xs text-foreground focus:border-[#E85D2A] focus:outline-none"
              />
              <div className="mt-3 flex items-center justify-between">
                <span className="font-mono text-[10px] text-muted">
                  {data.endpoints.telegramBotConfigured
                    ? "Bot token active"
                    : "TELEGRAM_BOT_TOKEN missing"}
                </span>
                <EditorialButton
                  type="submit"
                  variant="primary"
                  size="sm"
                  disabled={broadcasting}
                >
                  <Send className="h-3.5 w-3.5" />
                  {broadcasting ? "Sending..." : "Send Broadcast"}
                </EditorialButton>
              </div>
            </form>

            {/* Cron Dispatch Controls + JSON Result */}
            <div className="rounded-xl border border-hairline bg-surface p-5 lg:col-span-6">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2 font-mono text-[11px] uppercase tracking-widest text-[#5AB89F]">
                  <Bell className="h-3.5 w-3.5" />
                  IST Cron Dispatch Engine
                </div>
                <div className="flex items-center gap-2">
                  <EditorialButton
                    variant="outline"
                    size="sm"
                    disabled={cronRunning}
                    onClick={() => void handleCronTrigger(true)}
                  >
                    <Play className="h-3.5 w-3.5" />
                    Dry-Run
                  </EditorialButton>
                  <EditorialButton
                    variant="primary"
                    size="sm"
                    disabled={cronRunning}
                    onClick={() => void handleCronTrigger(false)}
                  >
                    <Bell className="h-3.5 w-3.5" />
                    Trigger Dispatch Now
                  </EditorialButton>
                </div>
              </div>

              <div className="mt-3 space-y-1 font-mono text-[10px] text-muted">
                <div>Webhook: {data.endpoints.telegramWebhookUrl}</div>
                <div>Cron POST: {data.endpoints.cronDispatchUrl}</div>
                <div>
                  Gemini: {data.endpoints.geminiModel} ·{" "}
                  {data.endpoints.cronSecretConfigured
                    ? "CRON_SECRET active"
                    : "CRON_SECRET missing"}
                </div>
              </div>

              {cronJson && (
                <pre className="mt-3 max-h-40 overflow-auto rounded-lg border border-hairline bg-background p-3 font-mono text-[10px] leading-relaxed text-foreground">
                  {cronJson}
                </pre>
              )}
            </div>
          </section>

          {/* 3. Global Announcements / Calendar Updates CRUD */}
          <section className="rounded-xl border border-hairline bg-surface p-5">
            <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2 font-mono text-[11px] uppercase tracking-widest text-foreground">
                <CalendarPlus className="h-4 w-4 text-[#E85D2A]" />
                Global Academic &amp; Competitive Exam Updates ({data.globalEvents.length})
              </div>
              {editingEventId && (
                <button
                  type="button"
                  onClick={resetEventForm}
                  className="font-mono text-[11px] text-[#E85D2A] hover:underline"
                >
                  Cancel edit
                </button>
              )}
            </div>

            <form
              onSubmit={handleSaveGlobalEvent}
              className="grid grid-cols-1 gap-2.5 sm:grid-cols-12"
            >
              <input
                required
                value={evtTitle}
                onChange={(e) => setEvtTitle(e.target.value)}
                placeholder="e.g., JEE Main Session 1 / GATE / University Notice"
                className="rounded-lg border border-hairline bg-background px-3 py-2 text-xs text-foreground sm:col-span-4"
              />
              <select
                value={evtType}
                onChange={(e) => {
                  const next = e.target.value as EventType;
                  setEvtType(next);
                  setEvtStress(getDefaultStressWeight(next));
                }}
                className="rounded-lg border border-hairline bg-background px-2.5 py-2 font-mono text-xs text-foreground sm:col-span-2"
              >
                <option value="exam">Exam</option>
                <option value="endsem">End-Sem</option>
                <option value="midsem">Mid-Sem</option>
                <option value="viva">Viva</option>
                <option value="assignment">Assignment</option>
                <option value="holiday">Holiday</option>
              </select>
              <input
                type="date"
                required
                value={evtStart}
                onChange={(e) => {
                  setEvtStart(e.target.value);
                  if (evtEnd < e.target.value) setEvtEnd(e.target.value);
                }}
                className="rounded-lg border border-hairline bg-background px-2.5 py-2 font-mono text-xs text-foreground sm:col-span-2"
              />
              <input
                type="date"
                required
                value={evtEnd}
                onChange={(e) => setEvtEnd(e.target.value)}
                className="rounded-lg border border-hairline bg-background px-2.5 py-2 font-mono text-xs text-foreground sm:col-span-2"
              />
              <div className="flex items-center gap-2 sm:col-span-2">
                <select
                  value={evtStress}
                  onChange={(e) =>
                    setEvtStress(Number(e.target.value) as StressWeight)
                  }
                  className="w-16 rounded-lg border border-hairline bg-background px-2 py-2 font-mono text-xs text-foreground"
                >
                  {[0, 1, 2, 3, 4, 5].map((w) => (
                    <option key={w} value={w}>
                      S{w}
                    </option>
                  ))}
                </select>
                <EditorialButton
                  type="submit"
                  variant="primary"
                  size="sm"
                  disabled={evtSaving}
                  className="flex-1"
                >
                  {editingEventId ? "Update" : "Publish"}
                </EditorialButton>
              </div>
            </form>

            {data.globalEvents.length > 0 && (
              <div className="mt-4 divide-y divide-hairline border-t border-hairline">
                {data.globalEvents.map((evt) => (
                  <div
                    key={evt.id}
                    className="flex flex-wrap items-center justify-between gap-3 py-3 text-xs"
                  >
                    <div className="flex min-w-0 items-center gap-3">
                      <span className="font-mono text-[11px] text-muted">
                        {formatShortDate(evt.start_date)}
                        {evt.end_date !== evt.start_date
                          ? ` – ${formatShortDate(evt.end_date)}`
                          : ""}
                      </span>
                      <span className="truncate font-medium text-foreground">
                        {evt.title}
                      </span>
                      <EventTypePill eventType={evt.event_type} />
                      <StressBadge weight={evt.stress_weight} compact />
                    </div>
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => {
                          setEditingEventId(evt.id);
                          setEvtTitle(evt.title);
                          setEvtType(evt.event_type);
                          setEvtStart(evt.start_date);
                          setEvtEnd(evt.end_date);
                          setEvtStress(evt.stress_weight);
                        }}
                        aria-label={`Edit ${evt.title}`}
                        className="rounded border border-hairline p-1.5 text-muted hover:text-foreground"
                      >
                        <Edit3 className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => void handleDeleteGlobalEvent(evt.id)}
                        aria-label={`Delete ${evt.title}`}
                        className="rounded border border-hairline p-1.5 text-muted hover:text-[#D6453A]"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>

          {/* 4. User Management & Webhook/Cron Logs */}
          <div className="grid grid-cols-1 gap-8 lg:grid-cols-12">
            {/* User Management with Search, Role Toggle, and Unlink Telegram (7 cols) */}
            <section className="lg:col-span-7">
              <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2 font-mono text-[11px] uppercase tracking-widest text-muted">
                  <Users className="h-3.5 w-3.5" />
                  User Management ({filteredDirectory.length})
                </div>
                <div className="relative">
                  <Search className="pointer-events-none absolute left-2.5 top-2 h-3.5 w-3.5 text-muted" />
                  <input
                    value={userSearch}
                    onChange={(e) => setUserSearch(e.target.value)}
                    placeholder="Search name, email, role..."
                    className="h-8 rounded-lg border border-hairline bg-surface pl-8 pr-3 text-xs text-foreground focus:border-[#E85D2A] focus:outline-none"
                  />
                </div>
              </div>

              <div className="divide-y divide-hairline border-y border-hairline">
                {filteredDirectory.length === 0 ? (
                  <div className="py-8 text-center font-mono text-xs text-muted">
                    No matching profiles found.
                  </div>
                ) : (
                  filteredDirectory.map((entry) => {
                    const isSelf = entry.id === adminId;
                    const busy = busyUserId === entry.id;
                    return (
                      <div
                        key={entry.id}
                        className="flex flex-wrap items-center justify-between gap-3 py-3.5"
                      >
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="truncate text-sm font-medium text-foreground">
                              {entry.fullName}
                            </span>
                            <span
                              className={cn(
                                "rounded-full px-2 py-0.5 font-mono text-[10px] uppercase",
                                entry.role === "admin"
                                  ? "bg-[#E85D2A]/15 text-[#E85D2A]"
                                  : "bg-surface-subtle text-muted"
                              )}
                            >
                              {entry.role}
                            </span>
                            {entry.telegramLinked ? (
                              <span className="inline-flex items-center gap-1 font-mono text-[10px] text-[#5AB89F]">
                                <CheckCircle2 className="h-3 w-3" />
                                Telegram Linked
                              </span>
                            ) : (
                              <span className="font-mono text-[10px] text-muted">
                                Unlinked
                              </span>
                            )}
                          </div>
                          <div className="mt-0.5 truncate font-mono text-[11px] text-muted">
                            {entry.email} · {entry.morningTime} /{" "}
                            {entry.checkinTime} IST
                          </div>
                        </div>

                        <div className="flex items-center gap-1.5">
                          {entry.telegramLinked && (
                            <EditorialButton
                              variant="outline"
                              size="sm"
                              disabled={busy}
                              onClick={() => void handleUnlinkTelegram(entry)}
                            >
                              <Unlink className="h-3 w-3" />
                              Unlink TG
                            </EditorialButton>
                          )}
                          {!isSelf && (
                            <EditorialButton
                              variant="outline"
                              size="sm"
                              disabled={busy}
                              onClick={() => void handleRoleToggle(entry)}
                            >
                              {entry.role === "admin"
                                ? "Set Student"
                                : "Make Admin"}
                            </EditorialButton>
                          )}
                        </div>
                      </div>
                    );
                  })
                )}
              </div>
            </section>

            {/* Webhook & Cron Logs Viewer (5 cols) */}
            <section className="lg:col-span-5">
              <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2 font-mono text-[11px] uppercase tracking-widest text-muted">
                  <Bell className="h-3.5 w-3.5" />
                  Dispatch &amp; Webhook Logs ({filteredLogs.length})
                </div>
                <div className="flex items-center gap-1 font-mono text-[10px]">
                  {(["all", "sent", "failed", "broadcast"] as const).map(
                    (f) => (
                      <button
                        key={f}
                        type="button"
                        onClick={() => setLogFilter(f)}
                        className={cn(
                          "rounded border px-2 py-0.5 uppercase",
                          logFilter === f
                            ? "border-[#E85D2A] text-[#E85D2A]"
                            : "border-hairline text-muted hover:text-foreground"
                        )}
                      >
                        {f}
                      </button>
                    )
                  )}
                </div>
              </div>

              <div className="divide-y divide-hairline border-y border-hairline">
                {filteredLogs.length === 0 ? (
                  <div className="py-8 text-center font-mono text-xs text-muted">
                    No matching logs yet.
                  </div>
                ) : (
                  filteredLogs.map((log) => (
                    <div
                      key={log.id}
                      className="flex items-center justify-between gap-3 py-3 text-xs"
                    >
                      <div className="min-w-0 font-mono">
                        <div className="truncate text-foreground">
                          {log.channel.toUpperCase()} · {log.slot_key}
                        </div>
                        <div className="mt-0.5 text-[10px] text-muted">
                          {new Date(log.sent_at).toLocaleString("en-IN", {
                            timeZone: "Asia/Kolkata",
                          })}
                          {log.external_message_id
                            ? ` · #${log.external_message_id}`
                            : ""}
                        </div>
                      </div>
                      <span
                        className={cn(
                          "shrink-0 rounded-full px-2 py-0.5 font-mono text-[10px] uppercase",
                          log.status === "sent"
                            ? "bg-[#2F6F5E]/15 text-[#5AB89F]"
                            : log.status === "failed"
                              ? "bg-[#D6453A]/15 text-[#E56B61]"
                              : "bg-surface-subtle text-muted"
                        )}
                      >
                        {log.status}
                      </span>
                    </div>
                  ))
                )}
              </div>
            </section>
          </div>
        </div>
      ) : null}
    </div>
  );
}
