import { randomUUID } from "node:crypto";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import type { Role } from "@prisma/client";
import { db } from "@/lib/db";
import { addDays, fromDateOnly, todayInCampaignTz } from "@/lib/dates";
import { assertVideoAccess, assignPastor, changeDay, getPastorDay, listMyDays, savePastorContent } from "@/modules/content/pastors";
import { getAdminEntries, getPublished, publishDay, saveContent } from "@/modules/content/service";

const TAG = `itest-pastor-${Date.now()}`;
const BASE = "2104-03-01";
const day = (n: number) => addDays(BASE, n);
type A = { id: string; roles: Role[] };
let team: A, pastor: A, other: A, member: A;

async function user(suffix: string, roles: Role[]): Promise<A> {
  const u = await db.user.create({ data: { email: `${TAG}-${suffix}@test.local`, name: `${TAG} ${suffix}`, passwordHash: "x", roles } });
  return { id: u.id, roles };
}
const write = (actor: A, date: string, title = "Graça", kind: "DEVOTIONAL" | "PRAYER" = "DEVOTIONAL") => savePastorContent(actor, { date, kind, title, body: "Texto" });
const approve = async (date: string) => changeDay(team, date, { action: "approve", submittedAt: (await getPastorDay(date))!.submittedAt! });
/** Preenche os quatro itens como o pastor. */
async function writeAll(actor: A, date: string) {
  await write(actor, date);
  await write(actor, date, "Oração", "PRAYER");
  await savePastorContent(actor, { date, kind: "VERSE", title: "Salmos 23:1", body: "O Senhor é o meu pastor." });
  await savePastorContent(actor, { date, kind: "VIDEO", title: "Vídeo", body: "https://youtu.be/M7lc1UVf-VE" });
}
const status = (s: number) => ({ status: s });

beforeAll(async () => {
  team = await user("equipe", ["MEMBER", "CONTENT"]);
  pastor = await user("pastor", ["MEMBER", "PASTOR"]);
  other = await user("outro", ["MEMBER", "PASTOR"]);
  member = await user("membro", ["MEMBER"]);
});
afterAll(async () => {
  const range = { gte: fromDateOnly(BASE), lte: fromDateOnly(day(30)) };
  await db.pastorDay.deleteMany({ where: { date: range } });
  await db.dailyContent.deleteMany({ where: { date: range } });
  await db.videoAsset.deleteMany({ where: { date: range } });
  await db.auditLog.deleteMany({ where: { actor: { email: { startsWith: TAG } } } });
  await db.user.deleteMany({ where: { email: { startsWith: TAG } } });
  await db.$disconnect();
});

describe("escala de pastores", () => {
  it("só a equipe escala, só pastor ativo, só data futura", async () => {
    await expect(assignPastor(pastor, day(0), pastor.id)).rejects.toMatchObject(status(403));
    await expect(assignPastor(team, day(0), member.id)).rejects.toMatchObject(status(400));
    await expect(assignPastor(team, addDays(todayInCampaignTz(), -1), pastor.id)).rejects.toMatchObject(status(409));
    await assignPastor(team, day(0), pastor.id);
    await assignPastor(team, day(0), other.id);
    expect((await getPastorDay(day(0)))?.pastorId).toBe(other.id);
    await assignPastor(team, day(0), null);
    expect(await getPastorDay(day(0))).toBeNull();
  });
});

describe("publicação do dia pela equipe", () => {
  it("dia novo só sai completo; dia já no ar aceita correção", async () => {
    const d = day(10);
    const put = (kind: "VERSE" | "VIDEO" | "DEVOTIONAL" | "PRAYER", title: string, body = "Texto") => saveContent(team.id, { date: d, kind, title, body, intent: "draft" });
    await put("VERSE", "Salmos 1");
    await expect(publishDay(team.id, d)).rejects.toMatchObject({ code: "day_incomplete" });
    await put("VIDEO", "Vídeo", "https://youtu.be/M7lc1UVf-VE");
    await put("DEVOTIONAL", "Texto");
    await put("PRAYER", "Oração");
    await publishDay(team.id, d);
    expect(await getPublished(d, "PRAYER")).toMatchObject({ title: "Oração", author: null });
    await db.dailyContent.deleteMany({ where: { date: fromDateOnly(d), kind: "PRAYER" } });
    await put("VERSE", "Salmos 2");
    await publishDay(team.id, d);
    expect(await getPublished(d, "VERSE")).toMatchObject({ title: "Salmos 2" });
  });
});

describe("aprovação", () => {
  it("pastor escreve só o próprio dia e nada sai sem aprovação", async () => {
    const d = day(1);
    await assignPastor(team, d, pastor.id);
    await expect(write(other, d)).rejects.toMatchObject(status(404));
    await expect(write(member, d)).rejects.toMatchObject(status(403));
    await expect(changeDay(pastor, d, { action: "submit" })).rejects.toMatchObject({ code: "day_incomplete" });
    expect((await getPastorDay(d))?.status).toBe("DRAFT");

    await write(pastor, d);
    await expect(changeDay(pastor, d, { action: "submit" })).rejects.toMatchObject({ code: "day_incomplete" });
    await writeAll(pastor, d);
    await changeDay(pastor, d, { action: "submit" });
    await expect(write(pastor, d, "Mudou")).rejects.toMatchObject(status(409));
    await expect(assignPastor(team, d, other.id)).rejects.toMatchObject(status(409));
    await expect(assignPastor(team, d, null)).rejects.toMatchObject(status(409));
    const submittedAt = (await getPastorDay(d))!.submittedAt!;
    await expect(changeDay(pastor, d, { action: "approve", submittedAt })).rejects.toMatchObject(status(403));
    expect(await getPublished(d, "DEVOTIONAL")).toBeNull();

    await approve(d);
    expect(await getPublished(d, "DEVOTIONAL")).toMatchObject({ title: "Graça", author: `${TAG} pastor` });
    await expect(write(pastor, d)).rejects.toMatchObject(status(409));
    expect((await listMyDays(pastor)).next.find((r) => r.date === d)).toMatchObject({ status: "APPROVED" });
  });

  it("aprovação de um envio antigo não vale para o reenvio", async () => {
    const d = day(2);
    await assignPastor(team, d, pastor.id);
    await writeAll(pastor, d);
    await changeDay(pastor, d, { action: "submit" });
    const submittedAt = (await getPastorDay(d))!.submittedAt!;
    await changeDay(pastor, d, { action: "withdraw" });
    await write(pastor, d, "Outro texto");
    await changeDay(pastor, d, { action: "submit" });
    await expect(changeDay(team, d, { action: "approve", submittedAt })).rejects.toMatchObject({ code: "day_status" });
  });

  it("devolver um dia futuro tira tudo da programação e libera a edição", async () => {
    const d = day(3);
    await assignPastor(team, d, pastor.id);
    await writeAll(pastor, d);
    await changeDay(pastor, d, { action: "submit" });
    await approve(d);
    expect((await getAdminEntries(d)).DEVOTIONAL.status).toBe("Publicado");
    await changeDay(team, d, { action: "return", note: "Rever a referência" });
    expect((await getAdminEntries(d)).DEVOTIONAL).toMatchObject({ status: "Rascunho", title: "Graça", hasPublished: false });
    expect(await getPublished(d, "VERSE")).toBeNull();
    expect(await getPastorDay(d)).toMatchObject({ status: "DRAFT", reviewNote: "Rever a referência" });
    await write(pastor, d, "Corrigido");
  });

  it("respeita o agendamento da equipe, e a correção da equipe mantém o autor", async () => {
    const d = day(4);
    await assignPastor(team, d, pastor.id);
    await writeAll(pastor, d);
    await saveContent(team.id, { date: d, kind: "DEVOTIONAL", title: "Graça!", body: "Texto", intent: "draft" });
    await saveContent(team.id, { date: d, kind: "PRAYER", title: "Equipe", body: "Texto", intent: "draft" });
    await saveContent(team.id, { date: d, kind: "VERSE", title: "Salmos", body: "Texto", intent: "schedule", scheduledAt: `${d}T12:00:00.000Z` });
    await expect(savePastorContent(pastor, { date: d, kind: "VERSE", title: "X", body: "Y" })).rejects.toMatchObject({ code: "team_scheduled" });
    await changeDay(pastor, d, { action: "submit" });
    await approve(d);
    const entries = await getAdminEntries(d);
    expect(entries.VERSE.scheduledAt).toBe(`${d}T12:00:00.000Z`);
    expect(await getPublished(d, "VERSE")).toBeNull();
    // Salvamento automático da equipe não derruba o agendamento.
    await saveContent(team.id, { date: d, kind: "VERSE", title: "Salmos 1", body: "Texto", intent: "draft" });
    expect((await getAdminEntries(d)).VERSE).toMatchObject({ title: "Salmos 1", scheduledAt: `${d}T12:00:00.000Z` });
    expect(await getPublished(d, "DEVOTIONAL")).toMatchObject({ title: "Graça!", author: `${TAG} pastor` });
  });

  it("vídeo: pastor acessa só as próprias datas e envia só em preparação", async () => {
    const d = day(5);
    await assignPastor(team, d, pastor.id);
    const id = randomUUID();
    await db.videoAsset.create({ data: { id, date: fromDateOnly(d), createdById: pastor.id, status: "PROCESSING", inputBytes: 1n } });
    await writeAll(pastor, d);
    await savePastorContent(pastor, { date: d, kind: "VIDEO", title: "Vídeo", body: `local:${id}` });
    await assertVideoAccess(pastor, d, { write: true });
    await assertVideoAccess(team, d, { write: true });
    await expect(assertVideoAccess(other, d)).rejects.toMatchObject(status(403));
    await expect(assertVideoAccess(member, d)).rejects.toMatchObject(status(403));
    // Vídeo em preparo cabe no rascunho, mas segura o envio.
    await expect(changeDay(pastor, d, { action: "submit" })).rejects.toMatchObject({ code: "video_not_ready" });
    await db.videoAsset.update({ where: { id }, data: { status: "READY" } });
    await changeDay(pastor, d, { action: "submit" });
    await assertVideoAccess(pastor, d);
    await expect(assertVideoAccess(pastor, d, { write: true })).rejects.toMatchObject(status(403));
  });
});
