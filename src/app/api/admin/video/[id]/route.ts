import { NextRequest } from "next/server";
import { z } from "zod";
import { db } from "@/lib/db";
import { json, notFound, route } from "@/lib/http";
import { toDateOnly } from "@/lib/dates";
import { requireAdminApiUser } from "@/modules/accounts/guards";
import { assertVideoAccess } from "@/modules/content/pastors";

type Ctx = { params: Promise<{ id: string }> };
export const GET = route<Ctx>(async (_req: NextRequest, { params }) => {
  const actor = await requireAdminApiUser();
  const id = z.string().uuid().parse((await params).id);
  const asset = await db.videoAsset.findUnique({ where: { id }, select: { date: true, id: true, status: true, duration: true, error: true } });
  if (!asset) throw notFound("Vídeo");
  const { date, ...body } = asset;
  await assertVideoAccess(actor, toDateOnly(date));
  return json(body);
});
