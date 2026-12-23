"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { motion, MotionConfig } from "framer-motion";
import {
  Bell,
  Calendar,
  Command,
  KanbanSquare,
  LayoutDashboard,
  Menu,
  Moon,
  Sun,
  X,
} from "lucide-react";
import { useAcaFlow } from "@/lib/demo-store";
import { cn } from "@/lib/utils";
import { CommandPalette } from "@/components/ui/CommandPalette";
import { AccountAuthMenu } from "@/components/auth/AccountAuthMenu";
import { AcaflowLogo } from "@/components/brand/AcaflowLogo";

const NAV_ITEMS = [
  { href: "/dashboard", label: "Dashboard", icon: LayoutDashboard },
  { href: "/calendar", label: "Calendar", icon: Calendar },
  { href: "/workflow", label: "Workflow", icon: KanbanSquare },
  { href: "/reminders", label: "Reminders", icon: Bell },
];

export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const { state, toggleTheme } = useAcaFlow();
  const [cmdOpen, setCmdOpen] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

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
    <MotionConfig reducedMotion="user">
      <div className="flex min-h-screen flex-col bg-background text-foreground">
        <header className="sticky top-0 z-40 border-b border-hairline bg-background/85 backdrop-blur-xl">
          <div className="mx-auto flex h-16 max-w-[1380px] items-center justify-between gap-4 px-4 sm:px-6 lg:px-8">
            {/* Left: Animated AcaFlow Logo + Wordmark */}
            <Link
              href="/"
              className="flex shrink-0 items-center text-foreground transition-opacity hover:opacity-90"
            >
              <AcaflowLogo variant="compact" size="md" animated />
            </Link>

            {/* Center: Clean Floating Pill Navigation with Sliding Active Indicator */}
            <nav
              aria-label="Primary navigation"
              className="hidden items-center gap-1 rounded-full border border-hairline bg-surface/80 p-1 md:flex"
            >
              {NAV_ITEMS.map((item) => {
                const Icon = item.icon;
                const isActive =
                  pathname === item.href ||
                  (item.href !== "/" && pathname.startsWith(item.href));
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    className={cn(
                      "relative inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full px-3.5 py-1.5 text-xs font-medium transition-colors",
                      isActive
                        ? "text-foreground"
                        : "text-muted hover:text-foreground"
                    )}
                  >
                    {isActive && (
                      <motion.span
                        layoutId="nav-active-pill"
                        transition={{
                          type: "spring",
                          stiffness: 420,
                          damping: 32,
                        }}
                        className="absolute inset-0 rounded-full border border-hairline bg-surface-subtle"
                      />
                    )}
                    <Icon className="relative z-10 h-3.5 w-3.5 shrink-0" />
                    <span className="relative z-10">{item.label}</span>
                  </Link>
                );
              })}
            </nav>

            {/* Right: Minimal Account + Theme Toggle */}
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setCmdOpen(true)}
                aria-label="Open quick command palette"
                title="Quick Command Palette (Ctrl+K)"
                className="hidden h-8 items-center gap-1 rounded-lg border border-hairline bg-surface px-2 font-mono text-[11px] text-muted transition-colors hover:border-[#E85D2A]/40 hover:text-foreground lg:inline-flex"
              >
                <Command className="h-3 w-3" />
                <span>K</span>
              </button>

              <AccountAuthMenu />

              <motion.button
                type="button"
                whileTap={{ scale: 0.94 }}
                onClick={toggleTheme}
                aria-label={`Switch to ${state.theme === "dark" ? "light" : "dark"} mode`}
                className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-hairline bg-surface text-muted transition-colors hover:border-[#E85D2A]/40 hover:text-foreground"
              >
                {state.theme === "dark" ? (
                  <Sun className="h-3.5 w-3.5" />
                ) : (
                  <Moon className="h-3.5 w-3.5" />
                )}
              </motion.button>

              <button
                type="button"
                onClick={() => setMobileMenuOpen((v) => !v)}
                aria-label="Toggle mobile menu"
                className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-hairline bg-surface text-muted md:hidden"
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
                    (item.href !== "/" && pathname.startsWith(item.href));
                  return (
                    <Link
                      key={item.href}
                      href={item.href}
                      onClick={() => setMobileMenuOpen(false)}
                      className={cn(
                        "flex items-center gap-2.5 rounded-lg px-3 py-2 text-sm font-medium",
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
                  className="mt-1 flex items-center gap-2.5 rounded-lg border border-hairline px-3 py-2 font-mono text-xs text-muted"
                >
                  <Command className="h-3.5 w-3.5" />
                  <span>Quick Command Palette (Ctrl+K)</span>
                </button>
              </div>
            </div>
          )}
        </header>

        <main className="flex-1">{children}</main>

        <footer className="border-t border-hairline bg-surface/50">
          <div className="mx-auto flex max-w-[1380px] flex-col items-start justify-between gap-4 px-4 py-7 text-xs text-muted sm:flex-row sm:items-center sm:px-6 lg:px-8">
            <div className="flex flex-wrap items-center gap-3">
              <Link href="/" className="inline-flex items-center">
                <AcaflowLogo variant="compact" size="sm" animated={false} />
              </Link>
              <span className="font-mono text-[11px]">
                · Exam-Aware Academic Calendar &amp; Reminders for Indian Students
              </span>
            </div>
            <div className="flex flex-wrap items-center gap-4 font-mono text-[11px]">
              <span>Asia/Kolkata (IST)</span>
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
                Public Semester Link
              </Link>
            </div>
          </div>
        </footer>

        <CommandPalette open={cmdOpen} onClose={() => setCmdOpen(false)} />
      </div>
    </MotionConfig>
  );
}
