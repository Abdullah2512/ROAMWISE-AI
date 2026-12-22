import React from "react";
import { RequireAuth } from "@/components/auth/RequireAuth";
import { AdminNav } from "@/components/admin/AdminNav";
import { AppShell } from "@/components/layout/AppShell";

export const metadata = { title: "Admin" };

export default function AdminLayout({ children }: { children: React.ReactNode }) {
  return (
    <AppShell>
      <RequireAuth role="admin">
        <div className="space-y-6">
          <AdminNav />
          {children}
        </div>
      </RequireAuth>
    </AppShell>
  );
}
