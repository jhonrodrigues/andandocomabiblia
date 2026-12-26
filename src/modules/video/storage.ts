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

/** Internet lenta pode demorar; só cancela sem progresso ou no teto, que fica abaixo do limite do proxy (30 min). */
const IDLE_TIMEOUT = 60_000;
const UPLOAD_TIMEOUT = 29 * 60_000;

export interface ReceiveLimits {
  maxBytes: number;
  tooLarge: HttpError;
  empty: HttpError;
}

/** Recebe bytes com backpressure e limite efetivo em `temporary`, e só no fim renomeia para `target`. */
export async function receiveToFile(stream: ReadableStream<Uint8Array>, declared: string | null, temporary: string, target: string, limits: ReceiveLimits) {
  if (declared && (!/^\d+$/.test(declared) || Number(declared) > limits.maxBytes)) throw limits.tooLarge;
  await mkdir(path.dirname(temporary), { recursive: true, mode: 0o700 });
  const file = await open(/*turbopackIgnore: true*/ temporary, "wx", 0o600);
  let bytes = 0;
  const reader = stream.getReader();
  const deadline = Date.now() + UPLOAD_TIMEOUT;
  const read = async () => {
    let timer: NodeJS.Timeout | undefined;
    const timedOut = new Promise<never>((_, reject) => {
      timer = setTimeout(() => reject(new HttpError(408, "upload_timeout", "O envio parou ou demorou demais. Tente novamente.")), Math.min(IDLE_TIMEOUT, deadline - Date.now()));
    });
    return Promise.race([reader.read(), timedOut]).finally(() => clearTimeout(timer));
  };
  try {
    for (;;) {
      const { done, value } = await read();
      if (done) break;
      bytes += value.byteLength;
      if (bytes > limits.maxBytes) throw limits.tooLarge;
      await file.writeFile(value);
    }
    if (!bytes) throw limits.empty;
    await file.close();
    await rename(temporary, target);
    return bytes;
  } catch (error) {
    await file.close().catch(() => undefined);
    await reader.cancel().catch(() => undefined);
    await rm(temporary, { force: true });
    throw error;
  } finally {
    reader.releaseLock();
  }
}

/** Recebe o vídeo com nome aleatório controlado pelo servidor. */
export async function receiveVideo(id: string, stream: ReadableStream<Uint8Array> | null, declared: string | null) {
  if (!stream) throw new HttpError(400, "video_empty", "Selecione um arquivo de vídeo.");
  const paths = videoPaths(id);
  const tooLarge = new HttpError(413, "video_too_large", "O vídeo deve ter no máximo 600 MB.");
  const bytes = await receiveToFile(stream, declared, paths.temporary, paths.input, { maxBytes: MAX_VIDEO_BYTES, tooLarge, empty: new HttpError(400, "video_empty", "O arquivo está vazio.") });
  return { id, bytes };
}
