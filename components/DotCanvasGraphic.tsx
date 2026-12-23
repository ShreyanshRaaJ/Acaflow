"use client";

import React, { useEffect, useRef } from "react";
import { cn } from "@/lib/utils";

interface DotCanvasGraphicProps {
  /**
   * "normal" -> emerald (#2F6F5E / #5AB89F)
   * "maintenance" -> burnt orange (#E85D2A / #F28A5B)
   */
  mode: "normal" | "maintenance";
  className?: string;
  /**
   * Spacing between dots in CSS pixels
   */
  spacing?: number;
}

const EMERALD_RGB: [number, number, number] = [90, 184, 159]; // #5AB89F
const EMERALD_DEEP_RGB: [number, number, number] = [47, 111, 94]; // #2F6F5E
const ORANGE_RGB: [number, number, number] = [232, 93, 42]; // #E85D2A
const ORANGE_BRIGHT_RGB: [number, number, number] = [245, 138, 91];

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

/**
 * Pure, frameless 60fps HTML5 <canvas> animated dot-matrix wave graphic.
 *
 * Strict visual rules:
 * - Zero borders, zero card frames, zero background rectangles, zero text inside/over.
 * - Soft radial mask fade seamlessly blends dots into the page canvas.
 * - Smoothly transitions between emerald (Normal) and burnt orange (Exam Maintenance),
 *   reacts gently to pointer hover/touch, and respects `prefers-reduced-motion`.
 */
export function DotCanvasGraphic({
  mode,
  className,
  spacing = 18,
}: DotCanvasGraphicProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const modeRef = useRef<"normal" | "maintenance">(mode);
  const pointerRef = useRef<{ x: number; y: number; active: boolean }>({
    x: -9999,
    y: -9999,
    active: false,
  });

  useEffect(() => {
    modeRef.current = mode;
  }, [mode]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const reducedMotion =
      typeof window !== "undefined" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    let rafId = 0;
    let width = 0;
    let height = 0;
    let dpr = 1;
    let blend = modeRef.current === "maintenance" ? 1 : 0; // 0 = emerald, 1 = orange
    let time = 0;

    const resize = () => {
      const rect = canvas.getBoundingClientRect();
      width = Math.max(1, rect.width);
      height = Math.max(1, rect.height);
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.floor(width * dpr);
      canvas.height = Math.floor(height * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };

    resize();
    const ro = new ResizeObserver(resize);
    ro.observe(canvas);

    const drawFrame = (isStatic = false) => {
      const targetBlend = modeRef.current === "maintenance" ? 1 : 0;
      blend = isStatic ? targetBlend : lerp(blend, targetBlend, 0.055);
      if (!isStatic) {
        time += 0.022;
      }

      ctx.clearRect(0, 0, width, height);

      const cols = Math.ceil(width / spacing) + 1;
      const rows = Math.ceil(height / spacing) + 1;
      const offsetX = (width - (cols - 1) * spacing) / 2;
      const offsetY = (height - (rows - 1) * spacing) / 2;

      const ptr = pointerRef.current;
      const ptrRadius = 115;

      const rBase = lerp(EMERALD_DEEP_RGB[0], ORANGE_RGB[0], blend);
      const gBase = lerp(EMERALD_DEEP_RGB[1], ORANGE_RGB[1], blend);
      const bBase = lerp(EMERALD_DEEP_RGB[2], ORANGE_RGB[2], blend);

      const rPeak = lerp(EMERALD_RGB[0], ORANGE_BRIGHT_RGB[0], blend);
      const gPeak = lerp(EMERALD_RGB[1], ORANGE_BRIGHT_RGB[1], blend);
      const bPeak = lerp(EMERALD_RGB[2], ORANGE_BRIGHT_RGB[2], blend);

      const cx = width * 0.5;
      const cy = height * 0.5;

      for (let row = 0; row < rows; row++) {
        const y = offsetY + row * spacing;
        const dyCenter = (y - cy) / (height * 0.5 || 1);

        for (let col = 0; col < cols; col++) {
          const x = offsetX + col * spacing;
          const dxCenter = (x - cx) / (width * 0.5 || 1);

          // Layered organic wave field
          const wave1 = Math.sin(col * 0.34 + time * 1.15 + Math.cos(row * 0.28 - time * 0.7));
          const wave2 = Math.cos((col - row) * 0.24 - time * 0.85);
          const radialDist = Math.sqrt(dxCenter * dxCenter + dyCenter * dyCenter);
          const pulse = (wave1 * 0.58 + wave2 * 0.42 + 1) * 0.5; // 0..1

          // Pointer ripple interaction
          let hoverBoost = 0;
          if (ptr.active) {
            const dx = x - ptr.x;
            const dy = y - ptr.y;
            const dist = Math.sqrt(dx * dx + dy * dy);
            if (dist < ptrRadius) {
              const norm = 1 - dist / ptrRadius;
              hoverBoost = norm * norm;
            }
          }

          const energy = Math.min(1, pulse * 0.78 + hoverBoost * 0.65);
          const radialAtten = Math.max(0, 1 - radialDist * 0.62);
          const alpha = (0.14 + energy * 0.68) * (0.35 + radialAtten * 0.65);
          const radius = 1.15 + energy * 1.9 + hoverBoost * 1.4;

          const r = Math.round(lerp(rBase, rPeak, energy));
          const g = Math.round(lerp(gBase, gPeak, energy));
          const b = Math.round(lerp(bBase, bPeak, energy));

          ctx.fillStyle = `rgba(${r}, ${g}, ${b}, ${alpha.toFixed(3)})`;
          ctx.beginPath();
          ctx.arc(x, y, radius, 0, Math.PI * 2);
          ctx.fill();
        }
      }

      if (!isStatic) {
        rafId = window.requestAnimationFrame(() => drawFrame(false));
      }
    };

    if (reducedMotion) {
      drawFrame(true);
    } else {
      rafId = window.requestAnimationFrame(() => drawFrame(false));
    }

    const handlePointerMove = (e: PointerEvent) => {
      const rect = canvas.getBoundingClientRect();
      pointerRef.current = {
        x: e.clientX - rect.left,
        y: e.clientY - rect.top,
        active: true,
      };
    };

    const handlePointerLeave = () => {
      pointerRef.current.active = false;
    };

    canvas.addEventListener("pointermove", handlePointerMove, { passive: true });
    canvas.addEventListener("pointerleave", handlePointerLeave, {
      passive: true,
    });

    return () => {
      window.cancelAnimationFrame(rafId);
      ro.disconnect();
      canvas.removeEventListener("pointermove", handlePointerMove);
      canvas.removeEventListener("pointerleave", handlePointerLeave);
    };
  }, [spacing]);

  // Re-render once when mode changes under reduced-motion
  useEffect(() => {
    const reducedMotion =
      typeof window !== "undefined" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (!reducedMotion) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    // Trigger ResizeObserver repaint cleanly via mode update on next frame
    modeRef.current = mode;
  }, [mode]);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className={cn("block h-full w-full touch-pan-y select-none", className)}
      style={{
        WebkitMaskImage:
          "radial-gradient(ellipse 76% 74% at 50% 50%, #000 38%, transparent 88%)",
        maskImage:
          "radial-gradient(ellipse 76% 74% at 50% 50%, #000 38%, transparent 88%)",
      }}
    />
  );
}
