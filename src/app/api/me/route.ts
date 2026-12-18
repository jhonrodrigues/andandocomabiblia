import { json, route } from "@/lib/http";
import { requireApiUser } from "@/modules/accounts/guards";
import { deleteOwnAccount, updateProfileName } from "@/modules/accounts/service";
import { endSession } from "@/modules/accounts/session";
import { NextRequest } from "next/server";
import { z } from "zod";
import { readJson } from "@/lib/http";

export const GET = route(async () => {
  const user = await requireApiUser();
  return json({ user: { id: user.id, name: user.name, email: user.email, roles: user.roles } });
});

export const PATCH = route(async (req: NextRequest) => {
  const user = await requireApiUser();
  const { name } = z.object({ name: z.string().trim().min(1).max(30) }).parse(await readJson(req));
  const updated = await updateProfileName(user.id, name);
  return json({ user: { id: updated.id, name: updated.name } });
});

export const DELETE = route(async (req: NextRequest) => {
  const user = await requireApiUser();
  z.object({ confirm: z.literal("EXCLUIR") }).parse(await readJson(req));
  await deleteOwnAccount(user.id, user.email);
  await endSession(); // limpa o cookie do navegador
  return json({ ok: true });
});
