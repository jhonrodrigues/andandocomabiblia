import { json, route } from "@/lib/http";
import { requireApiUser } from "@/modules/accounts/guards";
import { publicKey } from "@/modules/push/service";

// Chave pública VAPID (não é segredo). A privada nunca sai do servidor.
export const GET = route(async () => {
  await requireApiUser();
  return json({ publicKey: publicKey() });
});
