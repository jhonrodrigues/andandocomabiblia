import type { ReactNode } from "react";
import { AppShell } from "@/components/shell/AppShell";
import { requirePageUser } from "@/modules/accounts/guards";

export default async function MemberLayout({ children }: { children: ReactNode }) {
  const user = await requirePageUser();
  return <AppShell user={{ name: user.name }}>{children}</AppShell>;
}
