import { NextRequest } from "next/server";
import { z } from "zod";
import { isDateOnly } from "@/lib/dates";
import { json, readJson, route } from "@/lib/http";
import { requireAdminApiUser } from "@/modules/accounts/guards";
import { changeDay, dayActionSchema } from "@/modules/content/pastors";

type Ctx = { params: Promise<{ date: string }> };

/** Enviar e retirar (pastor do dia); aprovar e devolver (equipe). A permissão de cada ação é validada em changeDay. */
export const POST = route<Ctx>(async (req: NextRequest, { params }) => {
  const actor = await requireAdminApiUser();
  await changeDay(actor, z.string().refine(isDateOnly).parse((await params).date), dayActionSchema.parse(await readJson(req)));
  return json({ ok: true });
});
