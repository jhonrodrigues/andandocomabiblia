import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { randomUUID } from "node:crypto";
import { copyFile, mkdtemp, rm, stat } from "node:fs/promises";
import { db } from "@/lib/db";
import { processVideo } from "@/modules/video/worker";
import { videoPaths } from "@/modules/video/storage";

// Opt-in: requer FFmpeg/ffprobe e os dois vídeos sintéticos indicados pelo ambiente de teste.
describe.skipIf(process.env.VIDEO_REAL_FFMPEG_TEST !== "1")("conversão real FFmpeg", () => {
  const good = randomUUID();
  const long = randomUUID();
  const lease = randomUUID();
  const old = process.env.VIDEO_STORAGE_DIR;
  let dir: string;

  beforeAll(async () => {
    dir = await mkdtemp("/tmp/opencode/acb-video-ffmpeg-");
    process.env.VIDEO_STORAGE_DIR = dir;
    await copyFile("/tmp/opencode/video-sample.mp4", videoPaths(good).input);
    await copyFile("/tmp/opencode/video-too-long.mp4", videoPaths(long).input);
    for (const id of [good, long]) await db.videoAsset.create({ data: { id, date: new Date("2102-10-15T00:00:00Z"), createdById: randomUUID(), inputBytes: 10n, status: "PROCESSING", leaseToken: lease } });
  });
  afterAll(async () => {
    await db.videoAsset.deleteMany({ where: { id: { in: [good, long] } } });
    if (old === undefined) delete process.env.VIDEO_STORAGE_DIR; else process.env.VIDEO_STORAGE_DIR = old;
    await rm(dir, { recursive: true, force: true });
    await db.$disconnect();
  });
  it("converte um MP4 real para vídeo pronto", async () => {
    await processVideo(good, lease);
    const record = await db.videoAsset.findUniqueOrThrow({ where: { id: good } });
    expect(record.status, record.error ?? "").toBe("READY");
    expect(record.duration).toBe(2);
    expect((await stat(videoPaths(good).output)).size).toBeGreaterThan(0);
  }, 90_000);
  it("rejeita um vídeo real acima de 5 minutos", async () => {
    await processVideo(long, lease);
    const record = await db.videoAsset.findUniqueOrThrow({ where: { id: long } });
    expect(record.status).toBe("FAILED");
    expect(record.error).toContain("5 minutos");
  }, 90_000);
});
