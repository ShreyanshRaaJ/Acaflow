import React from "react";
import type { Metadata } from "next";
import { requireAdminUser } from "@/lib/supabase-server";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "AcaFlow",
  robots: {
    index: false,
    follow: false,
  },
};

/**
 * Server-side stealth protection for `/admin/*`.
 * Unauthenticated visitors and students (`role !== 'admin'`) are silently
 * redirected to `/dashboard` before any admin markup renders.
 */
export default async function AdminLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  await requireAdminUser();
  return <>{children}</>;
}
