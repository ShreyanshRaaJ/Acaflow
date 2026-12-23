"use client";

import React from "react";
import { cn } from "@/lib/utils";

interface AcaflowLogoProps {
  /**
   * - `showcase`: Prominent square animated brand showcase (Landing hero, loading screen)
   * - `compact`: Tightly cropped icon mark + "AcaFlow" wordmark (Navbar, Footer, Auth, Dashboard)
   * - `mark`: Icon mark only (no adjacent text)
   */
  variant?: "showcase" | "compact" | "mark";
  /**
   * Controls sizing of compact/mark/showcase containers
   */
  size?: "sm" | "md" | "lg" | "xl";
  /**
   * Use `logo-animated.gif` (default true) or crisp static cropped icon (`favicon.png`)
   */
  animated?: boolean;
  /**
   * Optional subtitle shown beside wordmark in compact mode
   */
  showTagline?: boolean;
  className?: string;
}

/**
 * Reusable AcaFlow Brand Logo component.
 *
 * Framing notes:
 * - `public/logo-animated.gif` is 640x360 (16:9) on pure black (#010101) with wide black
 *   side margins and a corner star at bottom-right (x > 85%).
 * - Rendering inside a tight `aspect-square overflow-hidden` frame with `object-cover object-center`
 *   cleanly clips the outer black side padding AND the bottom-right corner mark.
 * - On dark surfaces, `dark:mix-blend-screen` melts the pure black background seamlessly into the UI.
 * - On light surfaces, a sleek obsidian `#010101` rounded badge frames the glowing animated mark.
 * - Uses standard `<img>` so Next.js never freezes the GIF animation.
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
          "relative aspect-square shrink-0 overflow-hidden rounded-xl bg-[#010101] p-1 dark:bg-transparent dark:p-0",
          showcaseSizes[size],
          className
        )}
      >
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src="/logo-animated.gif"
          alt="AcaFlow — Academic Flow & Reminders"
          className="h-full w-full scale-[1.06] object-cover object-center dark:mix-blend-screen"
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
        "relative inline-flex shrink-0 items-center justify-center overflow-hidden rounded-md border border-zinc-900/15 bg-[#010101] dark:border-white/10 dark:bg-transparent",
        iconSizes[size]
      )}
    >
      {animated ? (
        /* eslint-disable-next-line @next/next/no-img-element */
        <img
          src="/logo-animated.gif"
          alt="AcaFlow emblem"
          className="h-full w-full origin-top scale-[1.58] object-cover object-[50%_18%] dark:mix-blend-screen"
        />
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
    return <span className={cn("inline-flex shrink-0", className)}>{iconMark}</span>;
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
