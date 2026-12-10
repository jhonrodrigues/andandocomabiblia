import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { randomUUID } from "node:crypto";
import sharp from "sharp";
import { db } from "@/lib/db";
import { fromDateOnly } from "@/lib/dates";
import { deleteContentVersion, getAdminEntries, getPublished, promoteDue, saveContent } from "@/modules/content/service";

const date = "2103-05-06";
const actor = randomUUID();
let image: string;
beforeAll(async () => {
  await db.user.create({ data: { id: actor, email: `${actor}@test.local`, name: "Editor", passwordHash: "test" } });
  const png = await sharp({ create: { width: 8, height: 8, channels: 3, background: "red" } }).png().toBuffer();
  image = `data:image/png;base64,${png.toString("base64")}`;
});
afterAll(async () => {
  await db.dailyContent.deleteMany({ where: { date: fromDateOnly(date) } });
  await db.user.deleteMany({ where: { id: actor } });
  await db.$disconnect();
});

describe("versões da imagem do versículo", () => {
  it("preserva a imagem publicada enquanto há rascunho e promove a imagem agendada", async () => {
    await saveContent(actor, { date, kind: "VERSE", title: "Salmos", body: "Texto", image, intent: "publish" });
    expect((await getPublished(date, "VERSE"))?.image).toMatch(/^data:image\/webp;base64,/);
    await saveContent(actor, { date, kind: "VERSE", title: "Novo", body: "Texto novo", image: null, intent: "draft" });
    expect((await getPublished(date, "VERSE"))?.image).toMatch(/^data:image\/webp;base64,/);
    expect((await getAdminEntries(date)).VERSE.image).toBeNull();
    await deleteContentVersion(actor, { date, kind: "VERSE", version: "draft" });
    expect((await getPublished(date, "VERSE"))?.image).toMatch(/^data:image\/webp;base64,/);
    const scheduledAt = new Date(Date.now() + 60_000).toISOString();
    await saveContent(actor, { date, kind: "VERSE", title: "Agendado", body: "Novo texto", image: null, intent: "schedule", scheduledAt });
    await promoteDue(new Date(Date.now() + 120_000));
    expect(await getPublished(date, "VERSE")).toMatchObject({ title: "Agendado", image: null });
  });
});
