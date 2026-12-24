import React from "react";
import { requireAdminUser } from "@/lib/supabase-server";
import { AdminConsoleClient } from "@/components/admin/AdminConsoleClient";

export const dynamic = "force-dynamic";

export default async function AdminPage() {
  const admin = await requireAdminUser();
  return (
    <AdminConsoleClient
      adminId={admin.user.id}
      adminEmail={admin.email}
      adminName={admin.fullName}
    />
  );
}
