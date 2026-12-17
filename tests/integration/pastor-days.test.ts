import { randomUUID } from "node:crypto";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import type { Role } from "@prisma/client";
import { db } from "@/lib/db";
import { addDays, fromDateOnly, todayInCampaignTz } from "@/lib/dates";
import { assertVideoAccess, assignPastor, changeDay, discardPastorDraft, getPastorDay, listMyDays, savePastorContent } from "@/modules/content/pastors";
import { getAdminEntries, getPublished, saveContent } from "@/modules/content/service";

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
/** Chega a hora do agendamento, só para as linhas desta data (o banco local pode ter outras agendadas). */
const arrive = (date: string) => db.dailyContent.updateMany({ where: { date: fromDateOnly(date), scheduledAt: { equals: new Date(`${date}T03:00:00Z`) } }, data: { scheduledAt: new Date(Date.now() - 1000) } });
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

describe("aprovação", () => {
  it("pastor escreve só o próprio dia e nada sai sem aprovação", async () => {
    const d = day(1);
    await assignPastor(team, d, pastor.id);
    await expect(write(other, d)).rejects.toMatchObject(status(404));
    await expect(write(member, d)).rejects.toMatchObject(status(403));
    await expect(changeDay(pastor, d, { action: "submit" })).rejects.toMatchObject({ code: "day_empty" });
    expect((await getPastorDay(d))?.status).toBe("DRAFT");

    await write(pastor, d);
    await changeDay(pastor, d, { action: "submit" });
    await expect(write(pastor, d, "Mudou")).rejects.toMatchObject(status(409));
    await expect(discardPastorDraft(pastor, d, "DEVOTIONAL")).rejects.toMatchObject(status(409));
    await expect(assignPastor(team, d, other.id)).rejects.toMatchObject(status(409));
    await expect(assignPastor(team, d, null)).rejects.toMatchObject(status(409));
    const submittedAt = (await getPastorDay(d))!.submittedAt!;
    await expect(changeDay(pastor, d, { action: "approve", submittedAt })).rejects.toMatchObject(status(403));
    expect((await getAdminEntries(d)).DEVOTIONAL.scheduledAt).toBeNull();
    expect(await getPublished(d, "DEVOTIONAL")).toBeNull();

    await approve(d);
    const [row] = await db.dailyContent.findMany({ where: { date: fromDateOnly(d) } });
    expect(row.scheduledAt?.toISOString()).toBe(`${d}T03:00:00.000Z`);
    expect(await getPublished(d, "DEVOTIONAL")).toBeNull();
    await arrive(d);
    expect(await getPublished(d, "DEVOTIONAL")).toMatchObject({ title: "Graça", author: `${TAG} pastor` });
    await expect(write(pastor, d)).rejects.toMatchObject(status(409));
    expect((await listMyDays(pastor)).next.find((r) => r.date === d)).toMatchObject({ status: "APPROVED", kinds: ["DEVOTIONAL"] });
  });

  it("aprovação de um envio antigo não vale para o reenvio", async () => {
    const d = day(2);
    await assignPastor(team, d, pastor.id);
    await write(pastor, d);
    await changeDay(pastor, d, { action: "submit" });
    const submittedAt = (await getPastorDay(d))!.submittedAt!;
    await changeDay(pastor, d, { action: "withdraw" });
    await write(pastor, d, "Outro texto");
    await changeDay(pastor, d, { action: "submit" });
    await expect(changeDay(team, d, { action: "approve", submittedAt })).rejects.toMatchObject({ code: "day_status" });
  });

  it("devolver cancela o agendamento e libera a edição", async () => {
    const d = day(3);
    await assignPastor(team, d, pastor.id);
    await write(pastor, d);
    await changeDay(pastor, d, { action: "submit" });
    await approve(d);
    await changeDay(team, d, { action: "return", note: "Rever a referência" });
    expect((await getAdminEntries(d)).DEVOTIONAL).toMatchObject({ status: "Rascunho", scheduledAt: null });
    expect(await getPastorDay(d)).toMatchObject({ status: "DRAFT", reviewNote: "Rever a referência" });
    await write(pastor, d, "Corrigido");
  });

  it("não publica nem altera o que é da equipe, e a correção da equipe mantém o autor", async () => {
    const d = day(4);
    await assignPastor(team, d, pastor.id);
    await write(pastor, d);
    await saveContent(team.id, { date: d, kind: "DEVOTIONAL", title: "Graça!", body: "Texto", intent: "draft" });
    await saveContent(team.id, { date: d, kind: "PRAYER", title: "Equipe", body: "Texto", intent: "draft" });
    await saveContent(team.id, { date: d, kind: "VERSE", title: "Salmos", body: "Texto", intent: "schedule", scheduledAt: `${d}T12:00:00.000Z` });
    await expect(savePastorContent(pastor, { date: d, kind: "VERSE", title: "X", body: "Y" })).rejects.toMatchObject({ code: "team_scheduled" });
    await changeDay(pastor, d, { action: "submit" });
    await approve(d);
    const entries = await getAdminEntries(d);
    expect(entries.PRAYER.status).toBe("Rascunho");
    expect(entries.VERSE.scheduledAt).toBe(`${d}T12:00:00.000Z`);
    await arrive(d);
    expect(await getPublished(d, "DEVOTIONAL")).toMatchObject({ title: "Graça!", author: `${TAG} pastor` });
  });

  it("vídeo: pastor acessa só as próprias datas e envia só em preparação", async () => {
    const d = day(5);
    await assignPastor(team, d, pastor.id);
    const id = randomUUID();
    await db.videoAsset.create({ data: { id, date: fromDateOnly(d), createdById: pastor.id, status: "READY", inputBytes: 1n } });
    await savePastorContent(pastor, { date: d, kind: "VIDEO", title: "Vídeo", body: `local:${id}` });
    await assertVideoAccess(pastor, d, { write: true });
    await assertVideoAccess(team, d, { write: true });
    await expect(assertVideoAccess(other, d)).rejects.toMatchObject(status(403));
    await expect(assertVideoAccess(member, d)).rejects.toMatchObject(status(403));
    await changeDay(pastor, d, { action: "submit" });
    await assertVideoAccess(pastor, d);
    await expect(assertVideoAccess(pastor, d, { write: true })).rejects.toMatchObject(status(403));
  });
});
