import { NextRequest } from "next/server";
import { z } from "zod";
import { json, readJson, route } from "@/lib/http";
import { requireApiUser } from "@/modules/accounts/guards";
import { setChallengeDone } from "@/modules/ebd/study";

type Ctx = { params: Promise<{ id: string }> };

export const PUT = route<Ctx>(async (req: NextRequest, { params }) => {
  const user = await requireApiUser();
  const { done } = z.object({ done: z.boolean() }).parse(await readJson(req));
  await setChallengeDone(user.id, z.string().uuid().parse((await params).id), done);
  return json({ ok: true });
});
