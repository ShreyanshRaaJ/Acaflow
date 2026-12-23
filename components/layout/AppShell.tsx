"use client";

import React, { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Bell,
  Calendar,
  Command,
  KanbanSquare,
  LayoutDashboard,
  Menu,
  Moon,
  Share2,
  Sun,
  X,
} from "lucide-react";
import { useAcaFlow } from "@/lib/demo-store";
import { getSelectableAcademicYears } from "@/lib/academic-year";
import { cn } from "@/lib/utils";
import { CommandPalette } from "@/components/ui/CommandPalette";
import { AccountAuthMenu } from "@/components/auth/AccountAuthMenu";

const NAV_ITEMS = [
  { href: "/dashboard", label: "Dashboard", icon: LayoutDashboard },
  { href: "/calendar", label: "Calendar", icon: Calendar },
  { href: "/workflow", label: "Workflow", icon: KanbanSquare },
  { href: "/reminders", label: "Reminders", icon: Bell },
  { href: "/c/btech-sem2", label: "Share Link", icon: Share2 },
];

export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const { state, stressSnapshot, toggleTheme, setActiveYear } = useAcaFlow();
  const [cmdOpen, setCmdOpen] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const yearOptions = useMemo(() => {
    const base = getSelectableAcademicYears();
    return base.includes(state.activeYear)
      ? base
      : [...base, state.activeYear].sort((a, b) => a - b);
  }, [state.activeYear]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setCmdOpen((prev) => !prev);
      } else if (e.key === "Escape") {
        setCmdOpen(false);
        setMobileMenuOpen(false);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  return (
    <div className="flex min-h-screen flex-col bg-background text-foreground">
      <header className="sticky top-0 z-40 border-b border-hairline bg-background/90 backdrop-blur-md">
        <div className="mx-auto flex h-14 max-w-[1380px] items-center justify-between gap-3 px-4 sm:px-6 lg:px-8">
          {/* Evergreen Editorial Brand Mark */}
          <div className="flex items-center gap-2.5">
            <Link
              href="/"
              className="flex shrink-0 items-center gap-2.5 text-foreground transition-opacity hover:opacity-85"
            >
              <span className="relative flex h-6 w-6 items-center justify-center rounded-[4px] border border-hairline bg-surface font-mono text-[11px] font-semibold">
                A
                <span className="absolute -right-0.5 -top-0.5 h-2 w-2 rounded-full bg-[#E85D2A]" />
              </span>
              <span className="font-serif text-xl tracking-tight">AcaFlow</span>
            </Link>

            {/* Dynamic Auto-Rollover Academic Year Selector */}
            <select
              value={state.activeYear}
              onChange={(e) => setActiveYear(Number(e.target.value))}
              aria-label="Select academic year"
              title="Auto-synced academic year — switch anytime to preview rollover"
              className="rounded border border-hairline bg-surface px-1.5 py-0.5 font-mono text-[11px] text-muted transition-colors hover:text-foreground focus:border-[#E85D2A] focus:outline-none"
            >
              {yearOptions.map((yr) => (
                <option key={yr} value={yr}>
                  {yr}
                </option>
              ))}
            </select>
          </div>

          {/* Desktop Navigation */}
          <nav
            aria-label="Primary navigation"
            className="hidden items-center gap-1 md:flex"
          >
            {NAV_ITEMS.map((item) => {
              const Icon = item.icon;
              const isActive =
                pathname === item.href ||
                (item.href === "/c/btech-sem2" && pathname.startsWith("/c/")) ||
                (item.href !== "/" && pathname.startsWith(item.href));
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={cn(
                    "inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-md px-2.5 py-1.5 text-xs font-medium transition-colors lg:px-3",
                    isActive
                      ? "border border-hairline bg-surface text-foreground"
                      : "text-muted hover:bg-surface-subtle hover:text-foreground"
                  )}
                >
                  <Icon className="h-3.5 w-3.5 shrink-0" />
                  <span>{item.label}</span>
                </Link>
              );
            })}
          </nav>

          {/* Right Controls */}
          <div className="flex items-center gap-2">
            {/* Live Exam-Engine Mode Pill */}
            <Link
              href="/dashboard"
              className={cn(
                "hidden shrink-0 items-center gap-1.5 whitespace-nowrap rounded-sm border px-2.5 py-1 font-mono text-[10px] uppercase tracking-wider lg:inline-flex",
                stressSnapshot.mode === "maintenance"
                  ? "border-[#E85D2A]/40 bg-[#E85D2A]/10 text-[#E85D2A]"
                  : "border-[#2F6F5E]/40 bg-[#2F6F5E]/10 text-[#2F6F5E] dark:text-[#5AB89F]"
              )}
              title={stressSnapshot.reason}
            >
              <span
                className={cn(
                  "h-1.5 w-1.5 rounded-full",
                  stressSnapshot.mode === "maintenance"
                    ? "bg-[#E85D2A]"
                    : "bg-[#2F6F5E]"
                )}
              />
              {stressSnapshot.mode === "maintenance"
                ? "Maintenance Mode"
                : "Normal Mode"}
            </Link>

            {/* Cmd+K Trigger */}
            <button
              type="button"
              onClick={() => setCmdOpen(true)}
              aria-label="Open quick command palette"
              className="hidden items-center gap-1.5 rounded-md border border-hairline bg-surface px-2.5 py-1.5 font-mono text-[11px] text-muted transition-colors hover:text-foreground sm:inline-flex"
            >
              <Command className="h-3 w-3" />
              <span>K</span>
            </button>

            {/* Account & Supabase Google OAuth */}
            <AccountAuthMenu />

            {/* Theme Toggle */}
            <button
              type="button"
              onClick={toggleTheme}
              aria-label={`Switch to ${state.theme === "dark" ? "light" : "dark"} mode`}
              className="inline-flex h-8 w-8 items-center justify-center rounded-md border border-hairline bg-surface text-muted transition-colors hover:text-foreground"
            >
              {state.theme === "dark" ? (
                <Sun className="h-3.5 w-3.5" />
              ) : (
                <Moon className="h-3.5 w-3.5" />
              )}
            </button>

            {/* Mobile menu toggle */}
            <button
              type="button"
              onClick={() => setMobileMenuOpen((v) => !v)}
              aria-label="Toggle mobile menu"
              className="inline-flex h-8 w-8 items-center justify-center rounded-md border border-hairline bg-surface text-muted md:hidden"
            >
              {mobileMenuOpen ? (
                <X className="h-4 w-4" />
              ) : (
                <Menu className="h-4 w-4" />
              )}
            </button>
          </div>
        </div>

        {/* Mobile Drawer */}
        {mobileMenuOpen && (
          <div className="border-t border-hairline bg-surface px-4 py-3 md:hidden">
            <div className="flex flex-col gap-1">
              {NAV_ITEMS.map((item) => {
                const Icon = item.icon;
                const isActive =
                  pathname === item.href ||
                  (item.href === "/c/btech-sem2" && pathname.startsWith("/c/"));
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    onClick={() => setMobileMenuOpen(false)}
                    className={cn(
                      "flex items-center gap-2.5 rounded-md px-3 py-2 text-sm font-medium",
                      isActive
                        ? "border border-hairline bg-surface-subtle text-foreground"
                        : "text-muted hover:text-foreground"
                    )}
                  >
                    <Icon className="h-4 w-4" />
                    <span>{item.label}</span>
                  </Link>
                );
              })}
              <button
                type="button"
                onClick={() => {
                  setMobileMenuOpen(false);
                  setCmdOpen(true);
                }}
                className="mt-1 flex items-center gap-2.5 rounded-md border border-hairline px-3 py-2 font-mono text-xs text-muted"
              >
                <Command className="h-3.5 w-3.5" />
                <span>Quick Command Palette (Ctrl+K)</span>
              </button>
            </div>
          </div>
        )}
      </header>

      <main className="flex-1">{children}</main>

      <footer className="border-t border-hairline bg-surface/60">
        <div className="mx-auto flex max-w-[1380px] flex-col items-start justify-between gap-4 px-4 py-6 text-xs text-muted sm:flex-row sm:items-center sm:px-6 lg:px-8">
          <div className="flex flex-wrap items-center gap-3">
            <span className="font-serif text-base text-foreground">AcaFlow</span>
            <span className="font-mono text-[11px]">
              · Evergreen Exam-Aware Platform for Indian College Students
            </span>
          </div>
          <div className="flex flex-wrap items-center gap-4 font-mono text-[11px]">
            <span>TZ: Asia/Kolkata (IST)</span>
            <span>Auto-Annual Sync ({state.activeYear})</span>
            <Link
              href="/api/calendar/export.ics"
              className="underline decoration-hairline underline-offset-4 hover:text-foreground"
            >
              Export .ICS
            </Link>
            <Link
              href="/c/btech-sem2"
              className="underline decoration-hairline underline-offset-4 hover:text-foreground"
            >
              Public B.Tech Calendar
            </Link>
          </div>
        </div>
      </footer>

      <CommandPalette open={cmdOpen} onClose={() => setCmdOpen(false)} />
    </div>
  );
}
