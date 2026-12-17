import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { randomUUID } from "node:crypto";
import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { db } from "@/lib/db";
import { fromDateOnly } from "@/lib/dates";
import { streamVideo } from "@/modules/video/stream";

const id = randomUUID();
const date = fromDateOnly("2102-09-09");
let dir: string;
const oldDir = process.env.VIDEO_STORAGE_DIR;

beforeAll(async () => {
  dir = await mkdtemp(path.join(tmpdir(), "acb-video-test-"));
  process.env.VIDEO_STORAGE_DIR = dir;
  await writeFile(path.join(dir, `${id}.mp4`), Buffer.from("0123456789"));
  await db.videoAsset.create({ data: { id, date, createdById: randomUUID(), status: "READY", inputBytes: 10n } });
});
afterAll(async () => {
  await db.dailyContent.deleteMany({ where: { publishedBody: `local:${id}` } });
  await db.videoAsset.deleteMany({ where: { id } });
  if (oldDir === undefined) delete process.env.VIDEO_STORAGE_DIR; else process.env.VIDEO_STORAGE_DIR = oldDir;
  await rm(dir, { recursive: true, force: true });
  await db.$disconnect();
});

describe("stream de vídeo próprio", () => {
  it("restringe prévia ao caminho administrativo até publicar e suporta reprodução parcial", async () => {
    await expect(streamVideo(id, null, false)).rejects.toMatchObject({ status: 404 });
    const preview = await streamVideo(id, "bytes=2-5", true);
    expect(preview.status).toBe(206);
    expect(preview.headers.get("content-range")).toBe("bytes 2-5/10");
    expect(await preview.text()).toBe("2345");
    const invalid = await streamVideo(id, "bytes=100-", true);
    expect(invalid.status).toBe(416);
    await db.dailyContent.create({ data: { date, kind: "VIDEO", publishedTitle: "Vídeo", publishedBody: `local:${id}`, publishedAt: new Date() } });
    // Publicado para o futuro: o link direto ainda não abre para o membro.
    await expect(streamVideo(id, null, false)).rejects.toMatchObject({ status: 404 });
    const past = fromDateOnly("2001-09-09");
    await db.videoAsset.update({ where: { id }, data: { date: past } });
    await db.dailyContent.updateMany({ where: { date, kind: "VIDEO" }, data: { date: past } });
    const published = await streamVideo(id, null, false);
    expect(published.status).toBe(200);
    expect(await published.text()).toBe("0123456789");
  });

  it("cancelar a resposta no meio não gera exceção não tratada", async () => {
    const bigId = randomUUID();
    await writeFile(path.join(dir, `${bigId}.mp4`), Buffer.alloc(16 * 1024 * 1024, 1));
    await db.videoAsset.create({ data: { id: bigId, date, createdById: randomUUID(), status: "READY", inputBytes: 1n } });
    const uncaught: unknown[] = [];
    const onUncaught = (err: unknown) => uncaught.push(err);
    process.on("uncaughtException", onUncaught);
    try {
      const whole = await streamVideo(bigId, "bytes=1000-", true);
      expect((await whole.arrayBuffer()).byteLength).toBe(16 * 1024 * 1024 - 1000);
      for (let i = 0; i < 5; i++) {
        const res = await streamVideo(bigId, null, true);
        const reader = res.body!.getReader();
        await reader.read();
        await reader.cancel();
      }
      await new Promise((resolve) => setTimeout(resolve, 300));
    } finally {
      process.off("uncaughtException", onUncaught);
      await db.videoAsset.deleteMany({ where: { id: bigId } });
    }
    expect(uncaught).toEqual([]);
  });
});
