"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  ArrowUpRight,
  Bell,
  CheckCircle2,
  Loader2,
  Play,
  RefreshCw,
  Shield,
  Users,
} from "lucide-react";
import { EditorialButton } from "@/components/ui/Primitives";
import { cn } from "@/lib/utils";

interface DirectoryEntry {
  id: string;
  email: string;
  fullName: string;
  role: "student" | "admin";
  telegramLinked: boolean;
  channel: string;
  createdAt: string;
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
    publicCalendars: number;
    totalCalendars: number;
    activeResolutions: number;
  };
  endpoints: {
    telegramWebhookUrl: string;
    cronDispatchUrl: string;
    telegramBotConfigured: boolean;
    cronSecretConfigured: boolean;
    geminiConfigured: boolean;
    geminiModel: string;
  };
  directory: DirectoryEntry[];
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
  const [updatingUserId, setUpdatingUserId] = useState<string | null>(null);
  const [cronResult, setCronResult] = useState<string>("");
  const [cronRunning, setCronRunning] = useState(false);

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

  const handleRoleToggle = async (entry: DirectoryEntry) => {
    const nextRole = entry.role === "admin" ? "student" : "admin";
    setUpdatingUserId(entry.id);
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
      await loadOverview();
    } finally {
      setUpdatingUserId(null);
    }
  };

  const handleCronCheck = async (dryRun: boolean) => {
    setCronRunning(true);
    setCronResult("");
    try {
      const res = await fetch("/api/admin/cron-trigger", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ dryRun }),
      });
      const json = (await res.json()) as {
        ok?: boolean;
        istDate?: string;
        istTime?: string;
        matchedUsers?: number;
        processedCount?: number;
        sentCount?: number;
        error?: string;
      };
      if (!res.ok || !json.ok) {
        setCronResult(`Error: ${json.error || res.status}`);
      } else {
        setCronResult(
          `${dryRun ? "Dry-run" : "Live"} OK · IST ${json.istDate} ${json.istTime} · matched ${json.matchedUsers ?? 0} users · processed ${json.processedCount ?? 0}`
        );
        if (!dryRun) void loadOverview();
      }
    } finally {
      setCronRunning(false);
    }
  };

  return (
    <div className="mx-auto max-w-[1260px] px-4 py-10 sm:px-6 lg:px-8">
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
        <div className="mt-5 rounded-xl border border-[#E85D2A]/40 bg-[#E85D2A]/10 px-4 py-3 text-xs text-foreground">
          {error}
        </div>
      )}

      {loading && !data ? (
        <div className="flex items-center justify-center gap-2 py-20 font-mono text-xs text-muted">
          <Loader2 className="h-4 w-4 animate-spin text-[#E85D2A]" />
          Loading Supabase telemetry...
        </div>
      ) : data ? (
        <>
          {/* KPI Strip */}
          <div className="grid grid-cols-2 divide-x divide-hairline border-b border-hairline py-6 sm:grid-cols-4">
            <div className="pr-4">
              <div className="font-mono text-3xl font-semibold tabular-mono text-foreground">
                {data.metrics.totalProfiles}
              </div>
              <div className="mt-1 font-mono text-[10px] uppercase tracking-wider text-muted">
                Registered Profiles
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
                {data.metrics.publicCalendars}/{data.metrics.totalCalendars}
              </div>
              <div className="mt-1 font-mono text-[10px] uppercase tracking-wider text-muted">
                Public Calendars
              </div>
            </div>
            <div className="pl-4">
              <div className="font-mono text-3xl font-semibold tabular-mono text-[#E85D2A]">
                {data.metrics.activeResolutions}
              </div>
              <div className="mt-1 font-mono text-[10px] uppercase tracking-wider text-muted">
                Active Habits
              </div>
            </div>
          </div>

          {/* Environment & Cron Controls */}
          <section className="border-b border-hairline py-6">
            <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-center">
              <div className="space-y-1.5 font-mono text-xs">
                <div className="flex flex-wrap items-center gap-3 text-[11px]">
                  <span className="inline-flex items-center gap-1.5">
                    <span
                      className={cn(
                        "h-2 w-2 rounded-full",
                        data.endpoints.telegramBotConfigured
                          ? "bg-[#5AB89F]"
                          : "bg-[#E85D2A]"
                      )}
                    />
                    Telegram Bot
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <span
                      className={cn(
                        "h-2 w-2 rounded-full",
                        data.endpoints.cronSecretConfigured
                          ? "bg-[#5AB89F]"
                          : "bg-[#E85D2A]"
                      )}
                    />
                    Cron Secret
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <span
                      className={cn(
                        "h-2 w-2 rounded-full",
                        data.endpoints.geminiConfigured
                          ? "bg-[#5AB89F]"
                          : "bg-[#E85D2A]"
                      )}
                    />
                    Gemini ({data.endpoints.geminiModel})
                  </span>
                </div>
                <div className="text-[11px] text-muted">
                  Webhook: {data.endpoints.telegramWebhookUrl}
                </div>
                <div className="text-[11px] text-muted">
                  Cron: {data.endpoints.cronDispatchUrl}
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <EditorialButton
                  variant="outline"
                  size="sm"
                  disabled={cronRunning}
                  onClick={() => void handleCronCheck(true)}
                >
                  <Play className="h-3.5 w-3.5" />
                  Cron Dry-Run
                </EditorialButton>
                <EditorialButton
                  variant="primary"
                  size="sm"
                  disabled={cronRunning}
                  onClick={() => void handleCronCheck(false)}
                >
                  <Bell className="h-3.5 w-3.5" />
                  Dispatch Now
                </EditorialButton>
              </div>
            </div>

            {cronResult && (
              <div className="mt-4 rounded-lg border border-hairline bg-surface-subtle/50 px-3.5 py-2 font-mono text-xs text-foreground">
                {cronResult}
              </div>
            )}
          </section>

          {/* Directory + Notifications Split */}
          <div className="mt-8 grid grid-cols-1 gap-8 lg:grid-cols-12">
            {/* User Directory (7 cols) */}
            <section className="lg:col-span-7">
              <div className="mb-3 flex items-center gap-2 font-mono text-[11px] uppercase tracking-widest text-muted">
                <Users className="h-3.5 w-3.5" />
                User Profiles ({data.directory.length})
              </div>
              <div className="divide-y divide-hairline border-y border-hairline">
                {data.directory.length === 0 ? (
                  <div className="py-8 text-center font-mono text-xs text-muted">
                    No profiles found in Supabase yet.
                  </div>
                ) : (
                  data.directory.map((entry) => {
                    const isSelf = entry.id === adminId;
                    return (
                      <div
                        key={entry.id}
                        className="flex flex-wrap items-center justify-between gap-3 py-3.5"
                      >
                        <div className="min-w-0">
                          <div className="flex items-center gap-2">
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
                            {entry.telegramLinked && (
                              <CheckCircle2
                                className="h-3.5 w-3.5 text-[#5AB89F]"
                                aria-label="Telegram linked"
                              />
                            )}
                          </div>
                          <div className="mt-0.5 truncate font-mono text-[11px] text-muted">
                            {entry.email}
                          </div>
                        </div>

                        {!isSelf && (
                          <EditorialButton
                            variant="outline"
                            size="sm"
                            disabled={updatingUserId === entry.id}
                            onClick={() => void handleRoleToggle(entry)}
                          >
                            {entry.role === "admin"
                              ? "Set Student"
                              : "Make Admin"}
                          </EditorialButton>
                        )}
                      </div>
                    );
                  })
                )}
              </div>
            </section>

            {/* Recent Notification Logs (5 cols) */}
            <section className="lg:col-span-5">
              <div className="mb-3 flex items-center gap-2 font-mono text-[11px] uppercase tracking-widest text-muted">
                <Bell className="h-3.5 w-3.5" />
                Recent Dispatches ({data.recentNotifications.length})
              </div>
              <div className="divide-y divide-hairline border-y border-hairline">
                {data.recentNotifications.length === 0 ? (
                  <div className="py-8 text-center font-mono text-xs text-muted">
                    No notification logs recorded yet.
                  </div>
                ) : (
                  data.recentNotifications.map((log) => (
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
        </>
      ) : null}
    </div>
  );
}
