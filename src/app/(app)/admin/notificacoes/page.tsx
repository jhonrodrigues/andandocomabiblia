import type { Metadata } from "next";
import { AdminHead } from "@/components/admin/AdminHead";
import { PushAdmin } from "@/components/admin/PushAdmin";
import { requirePageCapability } from "@/modules/accounts/guards";
import { listBroadcasts } from "@/modules/push/broadcast";

export const metadata: Metadata = { title: "Notificações" };

export default async function AdminPush() {
  const user = await requirePageCapability("plan:manage");
  return (
    <>
      <AdminHead user={user} section="notificacoes" title="Notificações" detail="Envie avisos agora ou deixe programados. O lembrete diário continua separado." />
      <PushAdmin {...await listBroadcasts()} />
    </>
  );
}
