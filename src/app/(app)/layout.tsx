import type { ReactNode } from "react";
import { AppShell } from "@/components/shell/AppShell";
import { AdminPortalShell } from "@/components/admin/AdminPortalShell";
import { notFound } from "next/navigation";
import { requestSurface } from "@/lib/request-surface";
import { requireAdminPageUser } from "@/modules/accounts/guards";
import { requirePageUser } from "@/modules/accounts/guards";

export default async function MemberLayout({ children }: { children: ReactNode }) {
  const surface = await requestSurface();
  if (surface === "ADMIN") {
    const user = await requireAdminPageUser();
    return <AdminPortalShell user={user}>{children}</AdminPortalShell>;
  }
  if (surface !== "APP") notFound();
  const user = await requirePageUser();
  return <AppShell user={{ name: user.name }}>{children}</AppShell>;
}
