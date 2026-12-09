import type { ReactNode } from "react";
import { requirePageCapability } from "@/modules/accounts/guards";

export default async function AdminLayout({ children }: { children: ReactNode }) {
  await requirePageCapability("admin:access");
  return children;
}
