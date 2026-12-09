import { NextRequest } from "next/server";
import { json, readJson, route } from "@/lib/http";
import { requireApiCapability } from "@/modules/accounts/guards";
import { activeSchema, setUserActive } from "@/modules/accounts/admin";

type Ctx = { params: Promise<{ id: string }> };

export const PUT = route<Ctx>(async (req: NextRequest, { params }) => {
  const actor = await requireApiCapability("users:manage");
  await setUserActive(actor.id, (await params).id, activeSchema.parse(await readJson(req)).isActive);
  return json({ ok: true });
});
