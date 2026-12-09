import { NextRequest } from "next/server";
import { json, readJson, route } from "@/lib/http";
import { requireApiCapability } from "@/modules/accounts/guards";
import { createEdition, createEditionSchema, listAllEditions } from "@/modules/bible/editions-admin";

export const GET = route(async () => {
  await requireApiCapability("versions:manage");
  return json({ editions: await listAllEditions() });
});

export const POST = route(async (req: NextRequest) => {
  const actor = await requireApiCapability("versions:manage");
  const e = await createEdition(actor.id, createEditionSchema.parse(await readJson(req)));
  return json({ edition: { code: e.code } }, 201);
});
