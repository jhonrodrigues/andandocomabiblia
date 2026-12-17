import { NextRequest } from "next/server";
import { z } from "zod";
import { isDateOnly } from "@/lib/dates";
import { json, readJson, route } from "@/lib/http";
import { requireApiCapability } from "@/modules/accounts/guards";
import { assignPastor, assignSchema } from "@/modules/content/pastors";

type Ctx = { params: Promise<{ date: string }> };

/** Define ou remove o pastor responsável pela data. */
export const PUT = route<Ctx>(async (req: NextRequest, { params }) => {
  const actor = await requireApiCapability("plan:manage");
  const { pastorId } = assignSchema.parse(await readJson(req));
  await assignPastor(actor, z.string().refine(isDateOnly).parse((await params).date), pastorId);
  return json({ ok: true });
});
