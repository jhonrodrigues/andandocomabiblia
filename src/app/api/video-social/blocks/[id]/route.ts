import { z } from "zod";
import { json, route } from "@/lib/http";
import { requireApiUser } from "@/modules/accounts/guards";
import { removeBlock } from "@/modules/video/social";

type Ctx = { params: Promise<{ id: string }> };

export const DELETE = route<Ctx>(async (_req, { params }) => {
  const user = await requireApiUser();
  await removeBlock(user.id, z.string().uuid().parse((await params).id));
  return json({ ok: true });
});
