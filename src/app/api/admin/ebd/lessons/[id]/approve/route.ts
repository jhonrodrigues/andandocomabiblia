import { NextRequest } from "next/server";
import { z } from "zod";
import { json, readJson, route } from "@/lib/http";
import { requireApiCapability } from "@/modules/accounts/guards";
import { approveLesson, approveSchema } from "@/modules/ebd/lessons";

type Ctx = { params: Promise<{ id: string }> };

/** Aprova e publica agora ou na data/hora indicada (horário de Brasília). */
export const POST = route<Ctx>(async (req: NextRequest, { params }) => {
  const actor = await requireApiCapability("ebd:lessons");
  const { publishAt } = approveSchema.parse(await readJson(req));
  await approveLesson(actor, z.string().uuid().parse((await params).id), publishAt);
  return json({ ok: true });
});
