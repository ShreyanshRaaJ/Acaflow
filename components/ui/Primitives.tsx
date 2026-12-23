"use client";

import React from "react";
import { createPortal } from "react-dom";
import { motion } from "framer-motion";
import { X } from "lucide-react";
import { cn } from "@/lib/utils";
import type { EventType, StressWeight } from "@/types/acaflow";

export interface EditorialButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: "primary" | "secondary" | "outline" | "ghost" | "sage";
  size?: "sm" | "md" | "lg";
}

export function EditorialButton({
  className,
  variant = "primary",
  size = "md",
  children,
  ...props
}: EditorialButtonProps) {
  const variantClasses: Record<
    NonNullable<EditorialButtonProps["variant"]>,
    string
  > = {
    primary:
      "bg-[#E85D2A] text-white hover:bg-[#d65020] border border-[#E85D2A]",
    sage: "bg-[#2F6F5E] text-white hover:bg-[#265c4d] border border-[#2F6F5E]",
    secondary:
      "bg-surface-subtle text-foreground hover:bg-surface border border-hairline",
    outline:
      "bg-transparent text-foreground hover:bg-surface-subtle border border-hairline",
    ghost: "bg-transparent text-muted hover:text-foreground hover:bg-surface-subtle border border-transparent",
  };

  const sizeClasses: Record<NonNullable<EditorialButtonProps["size"]>, string> =
    {
      sm: "h-8 px-3 text-xs",
      md: "h-10 px-4 text-sm",
      lg: "h-12 px-6 text-sm",
    };

  return (
    <motion.button
      whileHover={{ y: -1 }}
      whileTap={{ scale: 0.985 }}
      transition={{ type: "spring", stiffness: 460, damping: 28 }}
      className={cn(
        "inline-flex items-center justify-center gap-2 rounded-md font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E85D2A]/60 disabled:pointer-events-none disabled:opacity-45",
        variantClasses[variant],
        sizeClasses[size],
        className
      )}
      {...(props as React.ComponentProps<typeof motion.button>)}
    >
      {children}
    </motion.button>
  );
}

export function StressBadge({
  weight,
  compact = false,
}: {
  weight: StressWeight | number;
  compact?: boolean;
}) {
  const tone =
    weight >= 5
      ? "border-[#D6453A]/40 bg-[#D6453A]/12 text-[#E56B61] dark:text-[#F08076]"
      : weight >= 4
        ? "border-[#E85D2A]/40 bg-[#E85D2A]/12 text-[#E85D2A]"
        : weight >= 3
          ? "border-[#C88A2B]/40 bg-[#C88A2B]/12 text-[#C88A2B]"
          : weight >= 1
            ? "border-hairline bg-surface-subtle text-foreground"
            : "border-[#2F6F5E]/40 bg-[#2F6F5E]/12 text-[#2F6F5E] dark:text-[#55B39B]";

  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 rounded-sm border font-mono text-[11px] font-medium tracking-tight",
        compact ? "px-1.5 py-0.5" : "px-2 py-0.5",
        tone
      )}
    >
      <span>S{weight}</span>
      {!compact && <span className="opacity-70">/5</span>}
    </span>
  );
}

export function EventTypePill({ eventType }: { eventType: EventType }) {
  const styles: Record<EventType, string> = {
    holiday: "text-[#2F6F5E] dark:text-[#5AB89F] border-[#2F6F5E]/30 bg-[#2F6F5E]/10",
    assignment: "text-foreground border-hairline bg-surface-subtle",
    viva: "text-[#C88A2B] border-[#C88A2B]/35 bg-[#C88A2B]/10",
    practical: "text-[#C88A2B] border-[#C88A2B]/35 bg-[#C88A2B]/10",
    midsem: "text-[#E85D2A] border-[#E85D2A]/35 bg-[#E85D2A]/10",
    exam: "text-[#D6453A] border-[#D6453A]/35 bg-[#D6453A]/10",
    endsem: "text-[#D6453A] border-[#D6453A]/35 bg-[#D6453A]/10",
  };
  const labels: Record<EventType, string> = {
    holiday: "Holiday",
    assignment: "Assignment",
    viva: "Lab Viva",
    practical: "Practical",
    midsem: "Mid-Sem",
    exam: "Exam",
    endsem: "End-Sem",
  };
  return (
    <span
      className={cn(
        "inline-flex items-center rounded-sm border px-2 py-0.5 font-mono text-[10px] uppercase tracking-wider",
        styles[eventType]
      )}
    >
      {labels[eventType]}
    </span>
  );
}

export function ExamStressMeter({
  scorePercent,
  maxStress,
  totalStress,
  mode,
}: {
  scorePercent: number;
  maxStress: number;
  totalStress: number;
  mode: "normal" | "maintenance";
}) {
  const segments = 10;
  const filledCount = Math.round((scorePercent / 100) * segments);

  return (
    <div className="space-y-2.5">
      <div className="flex items-baseline justify-between gap-3">
        <div className="flex items-center gap-2">
          <span
            className={cn(
              "inline-block h-2 w-2 rounded-full",
              mode === "maintenance" ? "bg-[#E85D2A]" : "bg-[#2F6F5E]"
            )}
          />
          <span className="font-mono text-xs uppercase tracking-widest text-muted">
            5-Day Exam Stress Index
          </span>
        </div>
        <div className="font-mono text-xs tabular-mono">
          <span
            className={cn(
              "font-semibold",
              mode === "maintenance"
                ? "text-[#E85D2A]"
                : "text-[#2F6F5E] dark:text-[#5AB89F]"
            )}
          >
            {scorePercent}%
          </span>
          <span className="ml-2 text-muted">
            max {maxStress}/5 · sum {totalStress}
          </span>
        </div>
      </div>

      <div className="grid grid-cols-10 gap-1">
        {Array.from({ length: segments }).map((_, idx) => {
          const active = idx < filledCount;
          const isHot = idx >= 6;
          return (
            <motion.div
              key={idx}
              initial={false}
              animate={{
                opacity: active ? 1 : 0.22,
                scaleY: active ? 1 : 0.72,
              }}
              transition={{ type: "spring", stiffness: 320, damping: 24 }}
              className={cn(
                "h-2.5 rounded-[2px] origin-bottom",
                active
                  ? isHot
                    ? "bg-[#E85D2A]"
                    : "bg-[#2F6F5E]"
                  : "bg-muted/40"
              )}
            />
          );
        })}
      </div>
    </div>
  );
}

export function EditorialModal({
  open,
  onClose,
  title,
  subtitle,
  children,
  maxWidth = "max-w-2xl",
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  subtitle?: string;
  children: React.ReactNode;
  maxWidth?: string;
}) {
  if (!open || typeof document === "undefined") return null;

  return createPortal(
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-label={title}
      onClick={onClose}
    >
      <motion.div
        initial={{ opacity: 0, y: 12, scale: 0.98 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        exit={{ opacity: 0, y: 8 }}
        transition={{ type: "spring", stiffness: 380, damping: 30 }}
        onClick={(e) => e.stopPropagation()}
        className={cn(
          "w-full overflow-hidden rounded-lg border border-hairline bg-surface text-foreground",
          maxWidth
        )}
      >
        <div className="flex items-start justify-between gap-4 border-b border-hairline px-6 py-4">
          <div>
            <h3 className="font-serif text-2xl leading-tight text-foreground">
              {title}
            </h3>
            {subtitle && (
              <p className="mt-1 text-xs text-muted">{subtitle}</p>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="rounded-md border border-hairline p-1.5 text-muted transition-colors hover:bg-surface-subtle hover:text-foreground"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
        <div className="max-h-[78vh] overflow-y-auto p-6">{children}</div>
      </motion.div>
    </div>,
    document.body
  );
}
