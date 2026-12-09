import type { Metadata } from "next";
import { AdminHead } from "@/components/admin/AdminHead";
import { CommunityAdmin } from "@/components/admin/CommunityAdmin";
import { requirePageCapability } from "@/modules/accounts/guards";
import { getCommunity } from "@/modules/content/service";

export const metadata: Metadata = { title: "Links da comunidade" };

export default async function AdminCommunity() {
  const user = await requirePageCapability("plan:manage");
  return (
    <>
      <AdminHead user={user} section="comunidade" title="Links da comunidade" detail="Gerencie o convite exibido aos participantes." />
      <CommunityAdmin initial={await getCommunity()} />
    </>
  );
}
