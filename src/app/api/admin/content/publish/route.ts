import { NextRequest } from "next/server";
import { z } from "zod";
import { isDateOnly } from "@/lib/dates";
import { json, readJson, route } from "@/lib/http";
import { requireApiCapability } from "@/modules/accounts/guards";
import { publishDay } from "@/modules/content/service";

const schema = z.object({ date: z.string().refine(isDateOnly) });

/** Publica o dia inteiro. Datas futuras só aparecem para o membro quando chegam. */
export const POST = route(async (req: NextRequest) => {
  const actor = await requireApiCapability("plan:manage");
  await publishDay(actor.id, schema.parse(await readJson(req)).date);
  return json({ ok: true });
});
