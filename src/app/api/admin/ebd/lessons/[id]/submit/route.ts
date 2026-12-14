import { z } from "zod";
import { json, route } from "@/lib/http";
import { requireApiCapability } from "@/modules/accounts/guards";
import { submitLesson } from "@/modules/ebd/lessons";

type Ctx = { params: Promise<{ id: string }> };

export const POST = route<Ctx>(async (_req, { params }) => {
  const actor = await requireApiCapability("ebd:lessons");
  await submitLesson(actor, z.string().uuid().parse((await params).id));
  return json({ ok: true });
});
