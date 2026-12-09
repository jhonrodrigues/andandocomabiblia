import "server-only";
import { mkdir, statfs } from "node:fs/promises";
import { db } from "@/lib/db";
import { fromDateOnly } from "@/lib/dates";
import { HttpError } from "@/lib/http";
import { MAX_VIDEO_BYTES } from "./contracts";
import { storageRoot } from "./storage";

/** Reserva capacidade antes de aceitar bytes; o lock no Postgres vale entre réplicas. */
export async function reserveVideoUpload(id: string, date: string, actorId: string) {
  const root = storageRoot();
  await mkdir(root, { recursive: true, mode: 0o700 });
  await db.$transaction(async (tx) => {
    await tx.$executeRaw`SELECT pg_advisory_xact_lock(843078921)`;
    const active = await tx.videoAsset.count({ where: { status: { in: ["UPLOADING", "QUEUED", "PROCESSING"] } } });
    if (active >= 5) throw new HttpError(429, "video_queue_full", "Há vídeos aguardando conversão. Tente novamente em alguns minutos.");
    const disk = await statfs(root);
    if (disk.bavail * disk.bsize < (active + 1) * MAX_VIDEO_BYTES * 2) throw new HttpError(507, "video_storage_full", "Espaço insuficiente para receber e converter o vídeo.");
    await tx.videoAsset.create({ data: { id, date: fromDateOnly(date), createdById: actorId, status: "UPLOADING", inputBytes: 0 } });
    await tx.auditLog.create({ data: { actorId, action: "video.upload", entity: "VideoAsset", entityId: id, meta: { date } } });
  });
}
