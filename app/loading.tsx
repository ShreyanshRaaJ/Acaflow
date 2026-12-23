import React from "react";
import { AcaflowLogo } from "@/components/brand/AcaflowLogo";

export default function Loading() {
  return (
    <div className="flex min-h-[75vh] flex-col items-center justify-center bg-background px-4 text-center">
      <div className="flex flex-col items-center gap-5">
        <AcaflowLogo variant="showcase" size="lg" />
        <div className="flex flex-col items-center gap-2">
          <div className="h-0.5 w-36 overflow-hidden rounded-full bg-surface-subtle">
            <div className="h-full w-1/2 animate-pulse rounded-full bg-[#E85D2A]" />
          </div>
          <span className="font-mono text-[10px] uppercase tracking-widest text-muted">
            Loading Exam-Aware Workspace · IST
          </span>
        </div>
      </div>
    </div>
  );
}
