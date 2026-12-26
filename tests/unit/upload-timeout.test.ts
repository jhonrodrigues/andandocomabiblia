import { mkdtemp, readFile, readdir, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { HttpError } from "@/lib/http";
import { receiveToFile } from "@/modules/video/storage";

const limits = { maxBytes: 1000, tooLarge: new HttpError(413, "large", ""), empty: new HttpError(400, "empty", "") };
let dir: string;

beforeEach(async () => {
  dir = await mkdtemp(path.join(tmpdir(), "acb-upload-"));
  vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout", "Date"] });
});
afterEach(async () => {
  vi.useRealTimers();
  await rm(dir, { recursive: true, force: true });
});

/** Entrega um byte a cada `every` ms do relógio simulado. */
const slow = (count: number, every: number) => new ReadableStream<Uint8Array>({
  async pull(controller) {
    if (count-- <= 0) return controller.close();
    await new Promise((resolve) => setTimeout(resolve, every));
    controller.enqueue(new Uint8Array([1]));
  },
}, { highWaterMark: 0 });

async function receive(stream: ReadableStream<Uint8Array>) {
  let finished = false;
  const result = receiveToFile(stream, null, path.join(dir, "tmp"), path.join(dir, "final"), limits)
    .then((bytes) => ({ bytes }), (error: HttpError) => ({ code: error.code }))
    .finally(() => { finished = true; });
  while (!finished) {
    await vi.advanceTimersByTimeAsync(5_000);
    await new Promise((resolve) => setImmediate(resolve));
  }
  return result;
}

test("envio lento que continua progredindo passa de 5 minutos", async () => {
  expect(await receive(slow(20, 30_000))).toEqual({ bytes: 20 });
  expect(await readFile(path.join(dir, "final"))).toHaveLength(20);
});

test("envio parado é cancelado e não deixa arquivo", async () => {
  expect(await receive(slow(1, 90_000))).toEqual({ code: "upload_timeout" });
  expect(await readdir(dir)).toEqual([]);
});

test("envio que nunca termina é cancelado no teto", async () => {
  expect(await receive(slow(500, 30_000))).toEqual({ code: "upload_timeout" });
  expect(await readdir(dir)).toEqual([]);
});
