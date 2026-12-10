import { NextRequest } from "next/server";
import { z } from "zod";
import { json, readJson, route } from "@/lib/http";
import { isDateOnly } from "@/lib/dates";
import { requireApiCapability } from "@/modules/accounts/guards";
import { deleteContentSchema, deleteContentVersion, getAdminEntries, saveContent, saveContentSchema } from "@/modules/content/service";

export const GET = route(async (req: NextRequest) => {
  await requireApiCapability("plan:manage");
  const { date } = z.object({ date: z.string().refine(isDateOnly) }).parse(Object.fromEntries(req.nextUrl.searchParams));
  return json({ entries: await getAdminEntries(date) });
});

export const PUT = route(async (req: NextRequest) => {
  const actor = await requireApiCapability("plan:manage");
  await saveContent(actor.id, saveContentSchema.parse(await readJson(req)));
  return json({ ok: true });
});

export const DELETE = route(async (req: NextRequest) => {
  const actor = await requireApiCapability("plan:manage");
  await deleteContentVersion(actor.id, deleteContentSchema.parse(await readJson(req)));
  return json({ ok: true });
});
