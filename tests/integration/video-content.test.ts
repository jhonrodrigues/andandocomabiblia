import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { randomUUID } from "node:crypto";
import { db } from "@/lib/db";
import { fromDateOnly } from "@/lib/dates";
import { hashPassword } from "@/modules/accounts/password";
import { getPublished, saveContent } from "@/modules/content/service";

const date = "2101-05-21";
const id = randomUUID();
const pendingId = randomUUID();
let actor: string;

beforeAll(async () => {
  actor = (await db.user.create({ data: { email: `video-${id}@test.local`, name: "Teste", passwordHash: await hashPassword("senha-teste-123") } })).id;
  await db.videoAsset.create({ data: { id, date: fromDateOnly(date), createdById: actor, status: "READY", inputBytes: 100n } });
  await db.videoAsset.create({ data: { id: pendingId, date: fromDateOnly(date), createdById: actor, status: "QUEUED", inputBytes: 100n } });
});
afterAll(async () => {
  await db.dailyContent.deleteMany({ where: { date: fromDateOnly(date) } });
  await db.videoAsset.deleteMany({ where: { id: { in: [id, pendingId] } } });
  await db.user.deleteMany({ where: { id: actor } });
  await db.$disconnect();
});

describe("publicação de vídeo próprio", () => {
  it("mantém YouTube publicado durante rascunho e publica arquivo pronto", async () => {
    await saveContent(actor, { date, kind: "VIDEO", title: "Anterior", body: "https://youtu.be/M7lc1UVf-VE", intent: "publish" });
    await saveContent(actor, { date, kind: "VIDEO", title: "Novo", body: `local:${id}`, intent: "draft" });
    expect(await getPublished(date, "VIDEO")).toMatchObject({ title: "Anterior", videoId: "M7lc1UVf-VE" });
    await saveContent(actor, { date, kind: "VIDEO", title: "Novo", body: `local:${id}`, intent: "publish" });
    expect(await getPublished(date, "VIDEO")).toMatchObject({ title: "Novo", localVideoId: id });
  });
  it("recusa publicação de arquivo pendente ou de data errada", async () => {
    await expect(saveContent(actor, { date, kind: "VIDEO", title: "A", body: `local:${pendingId}`, intent: "publish" })).rejects.toMatchObject({ code: "video_not_ready" });
    await expect(saveContent(actor, { date: "2101-05-22", kind: "VIDEO", title: "A", body: `local:${id}`, intent: "publish" })).rejects.toMatchObject({ code: "video_not_ready" });
  });
});
