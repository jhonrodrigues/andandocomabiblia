import { z } from "zod";
import { json, route } from "@/lib/http";
import { requireApiUser } from "@/modules/accounts/guards";
import { reportComment } from "@/modules/video/social";

type Ctx = { params: Promise<{ id: string }> };

export const POST = route<Ctx>(async (_req, { params }) => {
  const user = await requireApiUser();
  return json(await reportComment(user.id, z.string().uuid().parse((await params).id)));
});
