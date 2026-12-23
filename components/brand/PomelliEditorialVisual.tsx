"use client";

import React, { useState } from "react";
import { BRAND_DNA, POMELLI_ASSET_PATHS } from "@/brand-dna.config";
import type { BrandAssetAvailability } from "@/types/acaflow";

/**
 * Automatically displays exported Google Labs Pomelli visuals from `/public/brand/`
 * (`hero-visual.png`, `brand-accent.png`) whenever present, and renders a bespoke
 * Swiss-editorial architectural SVG plate as an immediate museum-grade fallback.
 */
export function PomelliEditorialVisual({
  assets,
  mode = "normal",
  year,
}: {
  assets?: BrandAssetAvailability;
  mode?: "normal" | "maintenance";
  year?: number;
}) {
  const [imgFailed, setImgFailed] = useState(false);
  const showPomelliHero = Boolean(assets?.hasHeroVisual) && !imgFailed;

  if (showPomelliHero) {
    return (
      <div className="relative overflow-hidden rounded-md border border-hairline bg-surface">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={POMELLI_ASSET_PATHS.heroVisual}
          alt={`${BRAND_DNA.brandName} Editorial Visual`}
          onError={() => setImgFailed(true)}
          className="h-full w-full object-cover"
        />
        <div className="flex items-center justify-between border-t border-hairline bg-surface px-4 py-2 font-mono text-[10px] uppercase tracking-widest text-muted">
          <span>Pomelli Asset · Active</span>
          <span>{BRAND_DNA.edition}</span>
        </div>
      </div>
    );
  }

  const accentColor = mode === "maintenance" ? "#E85D2A" : "#2F6F5E";

  return (
    <div className="relative overflow-hidden rounded-md border border-hairline bg-surface">
      <div className="flex items-center justify-between border-b border-hairline px-4 py-2.5 font-mono text-[10px] uppercase tracking-widest text-muted">
        <span>PLATE 01 · EXAM-AWARE CHRONOGRAPH</span>
        <span className="flex items-center gap-1.5">
          <span
            className="h-1.5 w-1.5 rounded-full"
            style={{ backgroundColor: accentColor }}
          />
          {mode === "maintenance" ? "MAINTENANCE" : "NORMAL"}
        </span>
      </div>

      <div className="relative aspect-[16/10] w-full editorial-grid-bg p-5">
        <svg
          viewBox="0 0 480 280"
          className="h-full w-full"
          role="img"
          aria-label="AcaFlow editorial chronograph diagram"
        >
          {/* Architectural frame crosshairs */}
          <line
            x1="24"
            y1="140"
            x2="456"
            y2="140"
            stroke="currentColor"
            strokeOpacity="0.14"
            strokeDasharray="3 5"
          />
          <line
            x1="240"
            y1="20"
            x2="240"
            y2="260"
            stroke="currentColor"
            strokeOpacity="0.14"
            strokeDasharray="3 5"
          />

          {/* Concentric 12-month orbital rings */}
          <circle
            cx="150"
            cy="140"
            r="96"
            fill="none"
            stroke="currentColor"
            strokeOpacity="0.18"
            strokeWidth="1"
          />
          <circle
            cx="150"
            cy="140"
            r="68"
            fill="none"
            stroke={accentColor}
            strokeOpacity="0.85"
            strokeWidth="1.5"
            strokeDasharray={mode === "maintenance" ? "8 4" : "240 20"}
          />
          <circle
            cx="150"
            cy="140"
            r="38"
            fill="none"
            stroke="currentColor"
            strokeOpacity="0.25"
            strokeWidth="1"
          />

          {/* 12 month radial tick marks */}
          {Array.from({ length: 12 }).map((_, i) => {
            const angle = (i * 30 - 90) * (Math.PI / 180);
            const x1 = Number((150 + Math.cos(angle) * 88).toFixed(2));
            const y1 = Number((140 + Math.sin(angle) * 88).toFixed(2));
            const x2 = Number((150 + Math.cos(angle) * 96).toFixed(2));
            const y2 = Number((140 + Math.sin(angle) * 96).toFixed(2));
            const isExamMonth = i === 2 || i === 4 || i === 8 || i === 11;
            return (
              <line
                key={i}
                x1={x1}
                y1={y1}
                x2={x2}
                y2={y2}
                stroke={isExamMonth ? "#E85D2A" : "currentColor"}
                strokeOpacity={isExamMonth ? 1 : 0.4}
                strokeWidth={isExamMonth ? 2.5 : 1}
              />
            );
          })}

          {/* Center label */}
          <text
            x="150"
            y="136"
            textAnchor="middle"
            fill="currentColor"
            fontSize="11"
            fontFamily="monospace"
            opacity="0.6"
          >
            {year ? `IST · ${year}` : "IST · AUTO"}
          </text>
          <text
            x="150"
            y="153"
            textAnchor="middle"
            fill={accentColor}
            fontSize="13"
            fontFamily="monospace"
            fontWeight="600"
          >
            {mode === "maintenance" ? "15m FLOOR" : "60m FULL"}
          </text>

          {/* Right side: Stress Modulation Waveform */}
          <rect
            x="276"
            y="42"
            width="178"
            height="196"
            rx="4"
            fill="none"
            stroke="currentColor"
            strokeOpacity="0.16"
          />
          <text
            x="290"
            y="64"
            fill="currentColor"
            opacity="0.55"
            fontSize="9"
            fontFamily="monospace"
          >
            STREAK CONTINUITY CURVE
          </text>

          {/* Exam stress spike bars */}
          {[22, 34, 28, 74, 96, 88, 30, 26].map((h, idx) => {
            const x = 294 + idx * 19;
            const isPeak = h >= 70;
            return (
              <rect
                key={idx}
                x={x}
                y={192 - h}
                width="10"
                height={h}
                rx="1.5"
                fill={isPeak ? "#E85D2A" : "#2F6F5E"}
                fillOpacity={isPeak ? 0.9 : 0.45}
              />
            );
          })}

          {/* Unbroken streak baseline */}
          <path
            d="M 290 212 L 442 212"
            stroke="#2F6F5E"
            strokeWidth="2"
            strokeLinecap="round"
          />
          <circle cx="442" cy="212" r="3.5" fill="#2F6F5E" />
          <text
            x="290"
            y="227"
            fill="currentColor"
            opacity="0.6"
            fontSize="9"
            fontFamily="monospace"
          >
            0 BROKEN DAYS · EXAM SHIELD ON
          </text>
        </svg>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2 border-t border-hairline px-4 py-2 font-mono text-[10px] text-muted">
        <span>POMELLI BRAND DNA · #E85D2A / #2F6F5E</span>
        <span>AUTO-UPGRADES VIA /public/brand/hero-visual.png</span>
      </div>
    </div>
  );
}
