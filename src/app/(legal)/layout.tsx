import { notFound } from "next/navigation";
import type { ReactNode } from "react";
import { AppShell } from "@/components/shell/AppShell";
import { requestSurface } from "@/lib/request-surface";
import { getSessionUser } from "@/modules/accounts/session";

/** Páginas abertas a todos, com ou sem login: as lojas exigem um endereço público. */
export default async function LegalLayout({ children }: { children: ReactNode }) {
  if ((await requestSurface()) !== "APP") notFound();
  const user = await getSessionUser();
  return <AppShell user={user && { name: user.name }}>{children}</AppShell>;
}
