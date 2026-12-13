import type { ReactNode } from "react";
import { requirePageCapability } from "@/modules/accounts/guards";
import { AdminIdentityLink } from "@/components/admin/AdminIdentityLink";

export default async function AdminLayout({ children }: { children: ReactNode }) {
  await requirePageCapability("admin:access");
  return <>{children}{process.env.ADMIN_INPEACE_ONLY !== "true" && <AdminIdentityLink />}</>;
}
