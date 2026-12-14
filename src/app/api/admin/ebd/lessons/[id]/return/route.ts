import { NextRequest } from "next/server";
import { z } from "zod";
import { json, readJson, route } from "@/lib/http";
import { requireApiCapability } from "@/modules/accounts/guards";
import { returnLesson, returnSchema } from "@/modules/ebd/lessons";

type Ctx = { params: Promise<{ id: string }> };

export const POST = route<Ctx>(async (req: NextRequest, { params }) => {
  const actor = await requireApiCapability("ebd:manage");
  const { note } = returnSchema.parse(await readJson(req));
  await returnLesson(actor, z.string().uuid().parse((await params).id), note);
  return json({ ok: true });
});
