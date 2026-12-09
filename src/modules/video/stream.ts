import "server-only";
import { createReadStream } from "node:fs";
import { stat } from "node:fs/promises";
import { Readable } from "node:stream";
import { db } from "@/lib/db";
import { notFound } from "@/lib/http";
import { parseByteRange } from "./contracts";
import { videoPaths } from "./storage";

/** Apenas arquivos prontos; membro só recebe o vídeo efetivamente publicado. */
export async function streamVideo(id: string, rangeHeader: string | null, adminPreview: boolean): Promise<Response> {
  const asset = await db.videoAsset.findUnique({ where: { id } });
  if (!asset || asset.status !== "READY") throw notFound("Vídeo");
  if (!adminPreview) {
    const published = await db.dailyContent.findFirst({ where: { kind: "VIDEO", date: asset.date, publishedBody: `local:${id}`, publishedAt: { not: null } }, select: { id: true } });
    if (!published) throw notFound("Vídeo");
  }
  const filepath = videoPaths(id).output;
  const file = await stat(filepath).catch(() => null);
  if (!file?.isFile() || file.size === 0) throw notFound("Vídeo");
  const range = parseByteRange(rangeHeader, file.size);
  if (!range) return new Response(null, { status: 416, headers: { "Content-Range": `bytes */${file.size}`, "Cache-Control": "no-store" } });
  const headers = new Headers({
    "Content-Type": "video/mp4",
    "Content-Length": String(range.end - range.start + 1),
    "Accept-Ranges": "bytes",
    "Cache-Control": "private, no-store",
    "X-Content-Type-Options": "nosniff",
  });
  if (range.partial) headers.set("Content-Range", `bytes ${range.start}-${range.end}/${file.size}`);
  const stream = Readable.toWeb(createReadStream(filepath, { start: range.start, end: range.end })) as ReadableStream<Uint8Array>;
  return new Response(stream, { status: range.partial ? 206 : 200, headers });
}
