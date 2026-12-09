import { NextRequest } from "next/server";
import { json, readJson, route } from "@/lib/http";
import { requireApiUser } from "@/modules/accounts/guards";
import { changeOwnPassword, changePasswordSchema } from "@/modules/accounts/admin";
import { currentTokenHash } from "@/modules/accounts/session";

export const PUT = route(async (req: NextRequest) => {
  const user = await requireApiUser();
  const b = changePasswordSchema.parse(await readJson(req));
  await changeOwnPassword(user.id, b.current, b.next, await currentTokenHash());
  return json({ ok: true });
});
