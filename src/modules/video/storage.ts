import "server-only";
import path from "node:path";
import { mkdir, open, rename, rm } from "node:fs/promises";
import { HttpError } from "@/lib/http";
import { MAX_VIDEO_BYTES } from "./contracts";

/** Em produção é obrigatório apontar para um volume persistente montado no container. */
export function storageRoot(): string {
  const configured = process.env.VIDEO_STORAGE_DIR?.trim();
  if (!configured && process.env.NODE_ENV === "production") throw new HttpError(503, "video_storage_unconfigured", "Armazenamento de vídeos não configurado no servidor.");
  return path.resolve(/*turbopackIgnore: true*/ configured || path.join(process.cwd(), ".run", "videos"));
}

export function videoPaths(id: string) {
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(id)) throw new Error("Invalid asset id");
  const root = storageRoot();
  return { input: path.join(root, `${id}.input`), temporary: path.join(root, `${id}.uploading`), output: path.join(root, `${id}.mp4`), converting: path.join(root, `${id}.converting.mp4`) };
}

/** Recebe bytes com backpressure, limite efetivo e nome aleatório controlado pelo servidor. */
export async function receiveVideo(id: string, stream: ReadableStream<Uint8Array> | null, declared: string | null) {
  if (!stream) throw new HttpError(400, "video_empty", "Selecione um arquivo de vídeo.");
  if (declared && (!/^\d+$/.test(declared) || Number(declared) > MAX_VIDEO_BYTES)) throw new HttpError(413, "video_too_large", "O vídeo deve ter no máximo 250 MB.");
  const paths = videoPaths(id);
  await mkdir(storageRoot(), { recursive: true, mode: 0o700 });
  const file = await open(/*turbopackIgnore: true*/ paths.temporary, "wx", 0o600);
  let bytes = 0;
  const reader = stream.getReader();
  const timeout = AbortSignal.timeout(5 * 60_000);
  const timedOut = new Promise<never>((_, reject) => timeout.addEventListener("abort", () => reject(new HttpError(408, "video_upload_timeout", "O envio demorou demais. Tente novamente.")), { once: true }));
  try {
    for (;;) {
      const { done, value } = await Promise.race([reader.read(), timedOut]);
      if (done) break;
      bytes += value.byteLength;
      if (bytes > MAX_VIDEO_BYTES) throw new HttpError(413, "video_too_large", "O vídeo deve ter no máximo 250 MB.");
      await file.writeFile(value);
    }
    if (!bytes) throw new HttpError(400, "video_empty", "O arquivo está vazio.");
    await file.close();
    await rename(paths.temporary, paths.input);
    return { id, bytes };
  } catch (error) {
    await file.close().catch(() => undefined);
    await reader.cancel().catch(() => undefined);
    await rm(paths.temporary, { force: true });
    throw error;
  } finally {
    reader.releaseLock();
  }
}
