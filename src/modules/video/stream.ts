import "server-only";
import { createReadStream } from "node:fs";
import { stat } from "node:fs/promises";
import { db } from "@/lib/db";
import { campaignToday } from "@/lib/campaign";
import { toDateOnly } from "@/lib/dates";
import { notFound } from "@/lib/http";
import { parseByteRange } from "./contracts";
import { videoPaths } from "./storage";

/** Apenas arquivos prontos; membro só recebe o vídeo efetivamente publicado. */
export async function streamVideo(id: string, rangeHeader: string | null, adminPreview: boolean): Promise<Response> {
  const asset = await db.videoAsset.findUnique({ where: { id } });
  if (!asset || asset.status !== "READY") throw notFound("Vídeo");
  if (!adminPreview) {
    // Publicado para o futuro ainda não existe para o membro, nem pelo link direto.
    if (toDateOnly(asset.date) > campaignToday()) throw notFound("Vídeo");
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
  return new Response(fileByteStream(filepath, range.start, range.end), { status: range.partial ? 206 : 200, headers });
}

/**
 * Stream web de um trecho do arquivo. Evita Readable.toWeb: se o cliente cancela (seek, aba fechada) ou o servidor
 * encerra, o adaptador chamava enqueue num controller já fechado e derrubava o processo com uncaughtException.
 */
export function fileByteStream(filepath: string, start: number, end: number): ReadableStream<Uint8Array> {
  const file = createReadStream(filepath, { start, end });
  let finished = false;
  const finish = (action?: () => void) => {
    if (finished) return;
    finished = true;
    try {
      action?.();
    } catch {
      /* controller já encerrado */
    }
    file.destroy();
  };
  return new ReadableStream<Uint8Array>(
    {
      start(controller) {
        file.pause();
        file.on("data", (chunk: string | Buffer) => {
          if (finished) return;
          try {
            controller.enqueue(new Uint8Array(chunk as Buffer));
            if ((controller.desiredSize ?? 0) <= 0) file.pause();
          } catch {
            finish();
          }
        });
        file.on("end", () => finish(() => controller.close()));
        file.on("error", (err) => finish(() => controller.error(err)));
        file.on("close", () => finish(() => controller.error(new Error("Arquivo de vídeo encerrado antes do fim"))));
      },
      pull() {
        if (!finished) file.resume();
      },
      cancel() {
        finish();
      },
    },
    new ByteLengthQueuingStrategy({ highWaterMark: 256 * 1024 }),
  );
}
