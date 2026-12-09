import { NextRequest } from "next/server";
import { json, readJson, route } from "@/lib/http";
import { requireApiCapability } from "@/modules/accounts/guards";
import { updateEdition, updateEditionSchema } from "@/modules/bible/editions-admin";

type Ctx = { params: Promise<{ code: string }> };

export const PATCH = route<Ctx>(async (req: NextRequest, { params }) => {
  const actor = await requireApiCapability("versions:manage");
  await updateEdition(actor.id, (await params).code, updateEditionSchema.parse(await readJson(req)));
  return json({ ok: true });
});
