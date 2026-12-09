import { redirect } from "next/navigation";
import type { ReactNode } from "react";
import { AppShell } from "@/components/shell/AppShell";
import { getSessionUser } from "@/modules/accounts/session";

export default async function PublicLayout({ children }: { children: ReactNode }) {
  if (await getSessionUser()) redirect("/");
  return <AppShell user={null}>{children}</AppShell>;
}
