import { NextRequest } from "next/server";
import { z } from "zod";
import { db } from "@/lib/db";
import { json, notFound, route } from "@/lib/http";
import { requireAdminApiCapability } from "@/modules/accounts/guards";

type Ctx = { params: Promise<{ id: string }> };
export const GET = route<Ctx>(async (_req: NextRequest, { params }) => {
  await requireAdminApiCapability("plan:manage");
  const id = z.string().uuid().parse((await params).id);
  const asset = await db.videoAsset.findUnique({ where: { id }, select: { id: true, status: true, duration: true, error: true } });
  if (!asset) throw notFound("Vídeo");
  return json(asset);
});
