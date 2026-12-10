import { NextRequest } from "next/server";
import { z } from "zod";
import { json, readJson, route } from "@/lib/http";
import { requireApiCapability } from "@/modules/accounts/guards";
import { moderateComment, moderationSchema } from "@/modules/video/social";

type Ctx = { params: Promise<{ id: string }> };

export const PATCH = route<Ctx>(async (req: NextRequest, { params }) => {
  const actor = await requireApiCapability("plan:manage");
  const { action } = moderationSchema.parse(await readJson(req));
  await moderateComment(actor.id, z.string().uuid().parse((await params).id), action);
  return json({ ok: true });
});
