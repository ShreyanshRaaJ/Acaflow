"use client";

import React, { useEffect, useState } from "react";
import { CheckCircle2, LogIn, LogOut, Shield, User } from "lucide-react";
import { useAcaFlow } from "@/lib/demo-store";
import {
  getSupabaseBrowserClient,
  isSupabaseConfigured,
} from "@/lib/supabase";
import { getAppUrl } from "@/lib/app-url";
import { ACADEMIC_TRACK_OPTIONS, TRACK_GROUPS } from "@/lib/tracks";
import { EditorialButton, EditorialModal } from "@/components/ui/Primitives";
import { AcaflowLogo } from "@/components/brand/AcaflowLogo";

export function AccountAuthMenu() {
  const { state, updateUserProfile, selectAcademicTrack } = useAcaFlow();
  const [open, setOpen] = useState(false);
  const [supabaseUserEmail, setSupabaseUserEmail] = useState<string | null>(
    null
  );
  const [oauthLoading, setOauthLoading] = useState(false);
  const [authNotice, setAuthNotice] = useState<string>("");

  const [nameInput, setNameInput] = useState(state.user.full_name);
  const [emailInput, setEmailInput] = useState(state.user.email);
  const [instInput, setInstInput] = useState(state.user.institution);

  const supabaseEnabled = isSupabaseConfigured();

  useEffect(() => {
    setNameInput(state.user.full_name);
    setEmailInput(state.user.email);
    setInstInput(state.user.institution);
  }, [state.user.full_name, state.user.email, state.user.institution]);

  useEffect(() => {
    const supabase = getSupabaseBrowserClient();
    if (!supabase) return;

    const applyUser = (
      user: {
        id: string;
        email?: string;
        user_metadata?: Record<string, unknown>;
      } | null
    ) => {
      if (!user) {
        setSupabaseUserEmail(null);
        return;
      }
      setSupabaseUserEmail(user.email ?? null);
      const fullName =
        (user.user_metadata?.full_name as string | undefined) ||
        (user.user_metadata?.name as string | undefined);
      updateUserProfile({
        id: user.id,
        ...(user.email ? { email: user.email } : {}),
        ...(fullName ? { full_name: fullName } : {}),
      });
    };

    supabase.auth
      .getUser()
      .then(({ data }) => applyUser(data.user ?? null))
      .catch(() => {
        // Ignore transient network check
      });

    const { data: listener } = supabase.auth.onAuthStateChange(
      (_event, session) => {
        applyUser(session?.user ?? null);
      }
    );

    return () => {
      listener.subscription.unsubscribe();
    };
  }, [updateUserProfile]);

  const handleGoogleSignIn = async () => {
    const supabase = getSupabaseBrowserClient();
    if (!supabase) {
      setAuthNotice(
        "Supabase keys are not configured in .env.local yet — running in Local Demo Mode. You can customize your student profile below right now."
      );
      return;
    }

    setOauthLoading(true);
    setAuthNotice("");
    try {
      const redirectBase =
        typeof window !== "undefined" &&
        window.location.hostname === "localhost"
          ? window.location.origin
          : getAppUrl();
      const { error } = await supabase.auth.signInWithOAuth({
        provider: "google",
        options: {
          redirectTo: `${redirectBase}/auth/callback`,
        },
      });
      if (error) {
        if (/provider is not enabled/i.test(error.message)) {
          setAuthNotice(
            "Google provider is not enabled in Supabase Dashboard yet (Authentication → Providers → Google)."
          );
        } else {
          setAuthNotice(error.message);
        }
      }
    } finally {
      setOauthLoading(false);
    }
  };

  const handleSignOut = async () => {
    const supabase = getSupabaseBrowserClient();
    if (supabase) {
      await supabase.auth.signOut().catch(() => {});
    }
    setSupabaseUserEmail(null);
    setAuthNotice(
      supabaseEnabled
        ? "Signed out of your Google account."
        : "Signed out. Running in Local Demo Mode."
    );
  };

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    const nextName = nameInput.trim() || "Student";
    const nextEmail = emailInput.trim() || state.user.email;
    const nextInst = instInput.trim() || state.user.institution;

    updateUserProfile({
      full_name: nextName,
      email: nextEmail,
    });
    selectAcademicTrack(nextInst);

    const supabase = getSupabaseBrowserClient();
    if (supabase && supabaseUserEmail) {
      await supabase
        .from("users")
        .update({ full_name: nextName })
        .eq("id", state.user.id);
    }

    setAuthNotice("Student profile updated.");
    setTimeout(() => {
      setAuthNotice("");
      setOpen(false);
    }, 800);
  };

  const initials = (state.user.full_name || "A")
    .split(" ")
    .map((p) => p[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();

  const statusBadgeLabel = supabaseUserEmail
    ? "Connected"
    : supabaseEnabled
      ? "Not Signed In"
      : "Demo Mode";

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        aria-label="Account and Google Sign-In"
        title={
          supabaseUserEmail
            ? `Signed in as ${supabaseUserEmail}`
            : "Account / Google OAuth Sign-In"
        }
        className="inline-flex h-8 shrink-0 items-center gap-1.5 rounded-lg border border-hairline bg-surface px-2 font-mono text-[11px] text-foreground transition-colors hover:border-[#E85D2A]/60"
      >
        <span className="flex h-5 w-5 items-center justify-center rounded-sm bg-[#E85D2A]/15 font-mono text-[10px] font-semibold text-[#E85D2A]">
          {initials}
        </span>
        <span className="hidden xl:inline">
          {supabaseUserEmail ? "Google Sync" : "Account"}
        </span>
      </button>

      <EditorialModal
        open={open}
        onClose={() => setOpen(false)}
        title="Student Account & Cloud Sync"
        subtitle={
          supabaseEnabled
            ? "Sign in with Google via Supabase OAuth for PostgreSQL cloud sync and 2-way Telegram reminders."
            : "Running in Local Demo Mode. Add Supabase keys to enable Google OAuth cloud sync."
        }
        maxWidth="max-w-md"
      >
        <div className="space-y-5">
          {/* Framed Brand Identity Strip */}
          <div className="flex items-center justify-between rounded-md border border-hairline bg-surface-subtle/50 px-3.5 py-2.5">
            <AcaflowLogo variant="compact" size="sm" animated showTagline />
            <span className="font-mono text-[10px] uppercase tracking-wider text-muted">
              IST Cloud Sync
            </span>
          </div>

          {/* Supabase Google OAuth Block */}
          <div className="rounded-md border border-hairline bg-background p-4">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 font-mono text-[10px] uppercase tracking-widest text-muted">
                <Shield className="h-3.5 w-3.5 text-[#E85D2A]" />
                SUPABASE GOOGLE OAUTH
              </div>
              <span
                className={
                  supabaseUserEmail
                    ? "rounded-sm border border-[#2F6F5E]/40 bg-[#2F6F5E]/10 px-2 py-0.5 font-mono text-[10px] text-[#2F6F5E] dark:text-[#5AB89F]"
                    : "rounded-sm border border-hairline bg-surface px-2 py-0.5 font-mono text-[10px] text-muted"
                }
              >
                {statusBadgeLabel}
              </span>
            </div>

            {supabaseUserEmail ? (
              <div className="mt-3 space-y-3">
                <div className="flex items-center gap-2 text-xs text-foreground">
                  <CheckCircle2 className="h-4 w-4 text-[#2F6F5E] dark:text-[#5AB89F]" />
                  <span>Signed in as {supabaseUserEmail}</span>
                </div>
                <EditorialButton
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => void handleSignOut()}
                >
                  <LogOut className="h-3.5 w-3.5" />
                  Sign Out
                </EditorialButton>
              </div>
            ) : (
              <div className="mt-3 space-y-2.5">
                <p className="text-xs leading-relaxed text-muted">
                  Connect your Google account to sync calendars, streaks, and
                  2-way Telegram check-ins with PostgreSQL Row Level Security.
                </p>
                <EditorialButton
                  type="button"
                  variant="primary"
                  size="sm"
                  disabled={oauthLoading}
                  onClick={() => void handleGoogleSignIn()}
                  className="w-full"
                >
                  <LogIn className="h-3.5 w-3.5" />
                  {oauthLoading
                    ? "Redirecting to Google..."
                    : "Continue with Google"}
                </EditorialButton>
              </div>
            )}
          </div>

          {authNotice && (
            <div className="rounded-md border border-[#E85D2A]/35 bg-[#E85D2A]/10 px-3.5 py-2.5 text-xs text-foreground">
              {authNotice}
            </div>
          )}

          {/* Active Student Profile Form */}
          <form onSubmit={handleSaveProfile} className="space-y-3.5">
            <div className="flex items-center gap-1.5 font-mono text-[10px] uppercase tracking-widest text-muted">
              <User className="h-3.5 w-3.5" />
              Active Student Profile (IST)
            </div>
            <div>
              <label className="block font-mono text-[10px] uppercase tracking-wider text-muted">
                Full Name
              </label>
              <input
                value={nameInput}
                onChange={(e) => setNameInput(e.target.value)}
                className="mt-1 w-full rounded-md border border-hairline bg-background px-3 py-2 text-sm text-foreground focus:border-[#E85D2A] focus:outline-none"
              />
            </div>
            <div>
              <label className="block font-mono text-[10px] uppercase tracking-wider text-muted">
                College Email
              </label>
              <input
                type="email"
                value={emailInput}
                onChange={(e) => setEmailInput(e.target.value)}
                className="mt-1 w-full rounded-md border border-hairline bg-background px-3 py-2 font-mono text-xs text-foreground focus:border-[#E85D2A] focus:outline-none"
              />
            </div>
            <div>
              <label className="block font-mono text-[10px] uppercase tracking-wider text-muted">
                Academic Branch / Competitive Exam
              </label>
              <select
                value={
                  ACADEMIC_TRACK_OPTIONS.some((t) => t.label === instInput)
                    ? instInput
                    : ""
                }
                onChange={(e) => {
                  if (e.target.value) setInstInput(e.target.value);
                }}
                aria-label="Choose academic branch or competitive exam"
                className="mt-1 w-full rounded-md border border-hairline bg-background px-3 py-2 text-sm text-foreground focus:border-[#E85D2A] focus:outline-none"
              >
                <option value="">Select preset or type custom below...</option>
                {TRACK_GROUPS.map((group) => (
                  <optgroup key={group} label={group}>
                    {ACADEMIC_TRACK_OPTIONS.filter((t) => t.group === group).map(
                      (t) => (
                        <option key={t.id} value={t.label}>
                          {t.label}
                        </option>
                      )
                    )}
                  </optgroup>
                ))}
              </select>
              <input
                value={instInput}
                onChange={(e) => setInstInput(e.target.value)}
                placeholder="e.g., B.Tech ECE, NEET UG, UPSC CSE, BCA"
                className="mt-2 w-full rounded-md border border-hairline bg-background px-3 py-2 text-sm text-foreground focus:border-[#E85D2A] focus:outline-none"
              />
            </div>
            <div className="flex justify-end gap-2 border-t border-hairline pt-3">
              <EditorialButton
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setOpen(false)}
              >
                Close
              </EditorialButton>
              <EditorialButton type="submit" variant="sage" size="sm">
                Save Profile
              </EditorialButton>
            </div>
          </form>
        </div>
      </EditorialModal>
    </>
  );
}
