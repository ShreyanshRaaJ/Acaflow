"use client";

import React from "react";
import { cn } from "@/lib/utils";

interface AcaflowLogoProps {
  /**
   * - `showcase`: Prominent square animated lockup (loading screen)
   * - `compact`: Tightly cropped animated "A" emblem + "AcaFlow" wordmark (Navbar, Footer, Auth)
   * - `mark`: Tightly cropped animated "A" emblem only (Dashboard header)
   */
  variant?: "showcase" | "compact" | "mark";
  size?: "sm" | "md" | "lg" | "xl";
  animated?: boolean;
  showTagline?: boolean;
  className?: string;
}

/**
 * Reusable AcaFlow Brand Logo component for the burnt-orange (#E85D2A) &
 * emerald (#2F6F5E / #5AB89F) animated GIF (`640x360`, dark `#070A0B` backdrop).
 *
 * Emblem crop math (`variant="compact" | "mark"`):
 * - Inside the `640x360` GIF, the graduation-cap "A" + infinity ribbon spans y=23.6%..57.8%
 *   and the word "Acaflow" starts at y=60.5%.
 * - Using a tight inner `h-[78%] w-full overflow-hidden` clip frame with `origin-top` +
 *   `scale-[2.55] -translate-y-[53%]` centers the "A" emblem cleanly while clipping 100%
 *   of the bottom "Acaflow" wordmark and the far bottom-right corner star.
 */
export function AcaflowLogo({
  variant = "compact",
  size = "md",
  animated = true,
  showTagline = false,
  className,
}: AcaflowLogoProps) {
  if (variant === "showcase") {
    const showcaseSizes: Record<NonNullable<AcaflowLogoProps["size"]>, string> =
      {
        sm: "h-28 w-28",
        md: "h-40 w-40 sm:h-48 sm:w-48",
        lg: "h-48 w-48 sm:h-56 sm:w-56",
        xl: "h-56 w-56 sm:h-64 sm:w-64",
      };

    return (
      <div
        className={cn(
          "relative aspect-square shrink-0 overflow-hidden rounded-2xl bg-[#070A0B] dark:bg-transparent",
          showcaseSizes[size],
          className
        )}
      >
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src="/logo-animated.gif"
          alt="AcaFlow — Academic Flow & Reminders"
          className="h-full w-full scale-[1.36] object-cover object-center dark:brightness-[0.94] dark:contrast-[1.18] dark:mix-blend-screen"
        />
      </div>
    );
  }

  const iconSizes: Record<NonNullable<AcaflowLogoProps["size"]>, string> = {
    sm: "h-7 w-7",
    md: "h-8 w-8",
    lg: "h-10 w-10",
    xl: "h-12 w-12",
  };

  const iconMark = (
    <span
      className={cn(
        "relative inline-flex shrink-0 items-center justify-center overflow-hidden rounded-lg border border-zinc-900/15 bg-[#070A0B] dark:border-white/10 dark:bg-transparent",
        iconSizes[size]
      )}
    >
      {animated ? (
        <span className="block h-[78%] w-full overflow-hidden">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src="/logo-animated.gif"
            alt="AcaFlow emblem"
            className="h-full w-full origin-top -translate-y-[53%] scale-[2.55] object-cover object-top dark:brightness-[0.94] dark:contrast-[1.2] dark:mix-blend-screen"
          />
        </span>
      ) : (
        /* eslint-disable-next-line @next/next/no-img-element */
        <img
          src="/favicon.png"
          alt="AcaFlow emblem"
          className="h-full w-full object-cover object-center"
        />
      )}
    </span>
  );

  if (variant === "mark") {
    return (
      <span className={cn("inline-flex shrink-0", className)}>{iconMark}</span>
    );
  }

  return (
    <span
      className={cn("inline-flex shrink-0 items-center gap-2.5", className)}
    >
      {iconMark}
      <span className="flex flex-col leading-none">
        <span
          className={cn(
            "font-serif tracking-tight text-foreground",
            size === "sm"
              ? "text-lg"
              : size === "lg"
                ? "text-2xl"
                : "text-xl"
          )}
        >
          AcaFlow
        </span>
        {showTagline && (
          <span className="mt-0.5 font-mono text-[9px] uppercase tracking-widest text-muted">
            Academic Flow &amp; Reminders
          </span>
        )}
      </span>
    </span>
  );
}
