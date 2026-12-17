import { NextRequest } from "next/server";
import { z } from "zod";
import { db } from "@/lib/db";
import { toDateOnly } from "@/lib/dates";
import { notFound, route } from "@/lib/http";
import { requireAdminApiUser } from "@/modules/accounts/guards";
import { assertVideoAccess } from "@/modules/content/pastors";
import { streamVideo } from "@/modules/video/stream";

export const runtime = "nodejs";
type Ctx = { params: Promise<{ id: string }> };
export const GET = route<Ctx>(async (req: NextRequest, { params }) => {
  const actor = await requireAdminApiUser();
  const id = z.string().uuid().parse((await params).id);
  const asset = await db.videoAsset.findUnique({ where: { id }, select: { date: true } });
  if (!asset) throw notFound("Vídeo");
  await assertVideoAccess(actor, toDateOnly(asset.date));
  return streamVideo(id, req.headers.get("range"), true);
});
