import "server-only";
import { execFile } from "node:child_process";
import { promisify } from "node:util";
import { randomUUID } from "node:crypto";
import { open, rename, rm, stat } from "node:fs/promises";
import { db } from "@/lib/db";
import { MAX_VIDEO_SECONDS } from "./contracts";
import { videoPaths } from "./storage";

const exec = promisify(execFile);
const PROCESS_TIMEOUT = 10 * 60_000;
// Precisa ser maior que PROCESS_TIMEOUT, senão uma conversão em andamento é dada como interrompida.
const STALE_AFTER = 15 * 60_000;
// Precisa ser maior que o teto de envio em storage.ts, senão um envio lento é apagado no meio.
const UPLOAD_STALE_AFTER = 35 * 60_000;
class InvalidVideoError extends Error {}

async function validateSignature(file: string) {
  const handle = await open(file, "r");
  try {
    const b = Buffer.alloc(16);
    const { bytesRead } = await handle.read(b, 0, 16, 0);
    const mp4 = bytesRead >= 12 && b.toString("ascii", 4, 8) === "ftyp";
    const matroska = bytesRead >= 4 && b.subarray(0, 4).equals(Buffer.from([0x1a, 0x45, 0xdf, 0xa3]));
    const avi = bytesRead >= 12 && b.toString("ascii", 0, 4) === "RIFF" && b.toString("ascii", 8, 12) === "AVI ";
    if (!mp4 && !matroska && !avi) throw new InvalidVideoError("Envie um vídeo MP4, MOV, WebM ou AVI válido.");
  } finally {
    await handle.close();
  }
}

/** Converte um item já reservado. Sem shell, sem rede e com tempo/threads limitados. */
export async function processVideo(id: string, leaseToken: string) {
  const p = videoPaths(id);
  try {
    await validateSignature(p.input);
    const probe = await exec("ffprobe", ["-v", "error", "-protocol_whitelist", "file,pipe", "-format_whitelist", "mov,matroska,webm,avi", "-show_entries", "format=duration:stream=codec_type", "-of", "json", p.input], { timeout: 30_000, maxBuffer: 128 * 1024 });
    const metadata = JSON.parse(probe.stdout) as { format?: { duration?: string }; streams?: { codec_type?: string }[] };
    const duration = Number(metadata.format?.duration);
    if (!Number.isFinite(duration) || duration <= 0 || !metadata.streams?.some((s) => s.codec_type === "video")) throw new InvalidVideoError("Não foi possível reconhecer um vídeo válido.");
    if (duration > MAX_VIDEO_SECONDS) throw new InvalidVideoError("O vídeo ultrapassa o limite de 5 minutos.");
    await exec("ffmpeg", [
      "-nostdin", "-hide_banner", "-loglevel", "error", "-y", "-protocol_whitelist", "file,pipe", "-format_whitelist", "mov,matroska,webm,avi", "-i", p.input,
      "-map", "0:v:0", "-map", "0:a:0?", "-map_metadata", "-1", "-sn", "-dn",
      "-vf", "scale=w='min(720,iw)':h='min(1280,ih)':force_original_aspect_ratio=decrease:force_divisible_by=2",
      "-t", String(MAX_VIDEO_SECONDS), "-c:v", "libx264", "-preset", "medium", "-crf", "23", "-pix_fmt", "yuv420p", "-threads", "2",
      "-c:a", "aac", "-b:a", "128k", "-movflags", "+faststart", p.converting,
    ], { timeout: PROCESS_TIMEOUT, maxBuffer: 128 * 1024 });
    const output = await stat(p.converting);
    if (!output.size) throw new Error("A conversão gerou um arquivo vazio.");
    await rename(p.converting, p.output);
    const completed = await db.videoAsset.updateMany({ where: { id, status: "PROCESSING", leaseToken }, data: { status: "READY", duration, outputBytes: BigInt(output.size), error: null, leaseToken: null } });
    if (!completed.count) await rm(p.output, { force: true });
    await rm(p.input, { force: true });
  } catch (error) {
    const message = error instanceof InvalidVideoError
      ? error.message : "Não foi possível processar o vídeo. Verifique o arquivo e tente novamente.";
    await db.videoAsset.updateMany({ where: { id, status: "PROCESSING", leaseToken }, data: { status: "FAILED", error: message, leaseToken: null } });
    await Promise.all([rm(p.input, { force: true }), rm(p.converting, { force: true })]);
  }
}

let running = false;
/** Reserva atômica no banco; uma conversão por processo e recuperação após interrupção. */
export async function processVideoQueue() {
  if (running) return;
  running = true;
  try {
    // Após reinício, libera reservas antigas e remove apenas arquivos temporários gerados por estes jobs.
    const expired = await db.videoAsset.findMany({ where: { OR: [
      { status: "UPLOADING", updatedAt: { lt: new Date(Date.now() - UPLOAD_STALE_AFTER) } },
      { status: "PROCESSING", updatedAt: { lt: new Date(Date.now() - STALE_AFTER) } },
    ] }, select: { id: true, status: true, leaseToken: true, updatedAt: true } });
    for (const stale of expired) {
      const invalidated = await db.videoAsset.updateMany({ where: { id: stale.id, status: stale.status, leaseToken: stale.leaseToken, updatedAt: stale.updatedAt }, data: { status: "FAILED", leaseToken: null, error: "O processamento foi interrompido. Envie o vídeo novamente." } });
      if (invalidated.count) {
        const p = videoPaths(stale.id);
        await Promise.all([rm(p.temporary, { force: true }), rm(p.input, { force: true }), rm(p.converting, { force: true }), rm(p.output, { force: true })]);
      }
    }
    const candidate = await db.videoAsset.findFirst({ where: { status: "QUEUED" }, orderBy: { createdAt: "asc" }, select: { id: true } });
    if (!candidate) return;
    const leaseToken = randomUUID();
    const claimed = await db.videoAsset.updateMany({ where: { id: candidate.id, status: "QUEUED" }, data: { status: "PROCESSING", error: null, leaseToken } });
    if (claimed.count) await processVideo(candidate.id, leaseToken);
  } finally {
    running = false;
  }
}
