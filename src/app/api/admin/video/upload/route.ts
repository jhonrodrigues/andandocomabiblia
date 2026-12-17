import { NextRequest } from "next/server";
import { z } from "zod";
import { rm } from "node:fs/promises";
import { randomUUID } from "node:crypto";
import { db } from "@/lib/db";
import { isDateOnly } from "@/lib/dates";
import { HttpError, json, route } from "@/lib/http";
import { hit } from "@/lib/rate-limit";
import { requireAdminApiUser } from "@/modules/accounts/guards";
import { assertVideoAccess } from "@/modules/content/pastors";
import { receiveVideo, videoPaths } from "@/modules/video/storage";
import { reserveVideoUpload } from "@/modules/video/reservation";

export const runtime = "nodejs";

// Esta rota fica fora do proxy Next para evitar o buffer de 10 MB; autenticação,
// autorização, Host e origem continuam validados explicitamente no servidor.
export const POST = route(async (req: NextRequest) => {
  const actor = await requireAdminApiUser();
  const date = z.string().refine(isDateOnly).parse(req.nextUrl.searchParams.get("date"));
  await assertVideoAccess(actor, date, { write: true });
  const limit = await hit(`video-upload:${actor.id}`, 10, 60 * 60_000);
  if (!limit.allowed) throw new HttpError(429, "video_rate_limit", "Muitos envios. Tente novamente mais tarde.");
  const id = randomUUID();
  await reserveVideoUpload(id, date, actor.id);
  try {
    const upload = await receiveVideo(id, req.body, req.headers.get("content-length"));
    await db.videoAsset.update({ where: { id }, data: { inputBytes: BigInt(upload.bytes), status: "QUEUED" } });
  } catch (error) {
    await rm(videoPaths(id).input, { force: true });
    await db.videoAsset.updateMany({ where: { id, status: "UPLOADING" }, data: { status: "FAILED", error: "O envio não foi concluído. Tente novamente." } });
    throw error;
  }
  return json({ id, status: "QUEUED" }, 202);
});
