import { NextRequest } from "next/server";
import { json, readJson, route } from "@/lib/http";
import { requireApiCapability } from "@/modules/accounts/guards";
import { rolesSchema, setUserRoles } from "@/modules/accounts/admin";

type Ctx = { params: Promise<{ id: string }> };

export const PUT = route<Ctx>(async (req: NextRequest, { params }) => {
  const actor = await requireApiCapability("users:manage");
  await setUserRoles(actor.id, (await params).id, rolesSchema.parse(await readJson(req)));
  return json({ ok: true });
});
