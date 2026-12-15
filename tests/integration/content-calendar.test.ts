import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { randomUUID } from "node:crypto";
import { db } from "@/lib/db";
import { fromDateOnly } from "@/lib/dates";
import { deleteContentVersion, getAdminCalendar, getPublished, saveContent } from "@/modules/content/service";

const date = "2103-02-08";
const actor = randomUUID();
beforeAll(async () => {
  await db.user.create({ data: { id: actor, email: `${actor}@test.local`, name: "Editor teste", passwordHash: "test" } });
});
afterAll(async () => {
  await db.dailyContent.deleteMany({ where: { date: fromDateOnly(date) } });
  await db.user.deleteMany({ where: { id: actor } });
  await db.$disconnect();
});

describe("calendário editorial", () => {
  it("lista cada dia, identifica vazio, publicado, rascunho e agendado", async () => {
    await saveContent(actor, { date, kind: "VIDEO", title: "Vídeo", body: "https://youtu.be/M7lc1UVf-VE", intent: "publish" });
    await saveContent(actor, { date, kind: "DEVOTIONAL", title: "Texto", body: "Mensagem", intent: "draft" });
    await saveContent(actor, { date, kind: "VERSE", title: "Salmos", body: "Texto", intent: "schedule", scheduledAt: "2103-02-08T12:00:00.000Z" });
    await saveContent(actor, { date, kind: "PRAYER", title: "Oração", body: "Senhor, guia-nos.", intent: "publish" });
    expect(await getPublished(date, "PRAYER")).toMatchObject({ title: "Oração", body: "Senhor, guia-nos." });
    const calendar = await getAdminCalendar("2103-02");
    expect(calendar).toHaveLength(28);
    expect(calendar.find((day) => day.date === date)?.items).toMatchObject({ VIDEO: { published: true }, DEVOTIONAL: { draft: true }, VERSE: { scheduled: true }, PRAYER: { published: true } });
    expect(calendar.find((day) => day.date === "2103-02-09")?.items).toEqual({});
  });
  it("exclui somente rascunho/agendamento sem apagar versão publicada", async () => {
    await saveContent(actor, { date, kind: "VIDEO", title: "Novo", body: "https://youtu.be/M7lc1UVf-VE", intent: "draft" });
    await deleteContentVersion(actor, { date, kind: "VIDEO", version: "draft" });
    expect(await getPublished(date, "VIDEO")).toMatchObject({ title: "Vídeo" });
  });
  it("despublica sem apagar rascunho e registra auditoria", async () => {
    await saveContent(actor, { date, kind: "VIDEO", title: "Novo", body: "https://youtu.be/M7lc1UVf-VE", intent: "draft" });
    await deleteContentVersion(actor, { date, kind: "VIDEO", version: "published" });
    expect(await getPublished(date, "VIDEO")).toBeNull();
    const day = (await getAdminCalendar("2103-02")).find((d) => d.date === date);
    expect(day?.items.VIDEO).toMatchObject({ draft: true, published: false });
    expect(await db.auditLog.count({ where: { actorId: actor, action: "content.unpublish" } })).toBe(1);
  });
  it("despublicar vídeo próprio preserva o arquivo registrado", async () => {
    const assetId = randomUUID();
    await db.videoAsset.create({ data: { id: assetId, date: fromDateOnly(date), createdById: actor, status: "READY", inputBytes: 123n } });
    try {
      await saveContent(actor, { date, kind: "VIDEO", title: "Vídeo próprio", body: `local:${assetId}`, intent: "publish" });
      await deleteContentVersion(actor, { date, kind: "VIDEO", version: "published" });
      expect(await db.videoAsset.findUnique({ where: { id: assetId } })).toMatchObject({ status: "READY" });
    } finally {
      await db.videoAsset.deleteMany({ where: { id: assetId } });
    }
  });
  it("mostra vídeo convertido ainda não selecionado no dia de envio", async () => {
    const assetId = randomUUID();
    const uploadDate = fromDateOnly("2103-02-09");
    await db.videoAsset.create({ data: { id: assetId, date: uploadDate, createdById: actor, status: "READY", inputBytes: 123n } });
    try {
      const day = (await getAdminCalendar("2103-02")).find((d) => d.date === "2103-02-09");
      expect(day?.items.VIDEO).toMatchObject({ uploadStatus: "READY", published: false, draft: false });
    } finally {
      await db.videoAsset.deleteMany({ where: { id: assetId } });
    }
  });
});
