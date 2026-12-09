import { notFound, redirect } from "next/navigation";
import type { ReactNode } from "react";
import { AdminLoginFrame } from "@/components/admin/AdminLoginFrame";
import { can } from "@/modules/accounts/permissions";
import { getSessionUser } from "@/modules/accounts/session";
import { requestSurface } from "@/lib/request-surface";

export default async function PortalPublicLayout({ children }: { children: ReactNode }) {
  if ((await requestSurface()) !== "ADMIN") notFound();
  const user = await getSessionUser("ADMIN");
  if (user && can(user.roles, "admin:access")) redirect("/");
  return <AdminLoginFrame>{children}</AdminLoginFrame>;
}
