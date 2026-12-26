import { afterAll, beforeAll, describe, expect, it } from "vitest";
import type { Role } from "@prisma/client";
import { db } from "@/lib/db";
import { fromDateOnly } from "@/lib/dates";
import { hashPassword, verifyPassword } from "@/modules/accounts/password";
import { changeOwnPassword, resetUserPassword, setUserActive, setUserRoles } from "@/modules/accounts/admin";
import { registerMember } from "@/modules/accounts/service";
import { setSetting } from "@/modules/settings";
import { setBibleProviderForTests } from "@/integrations/bible";
import type { BibleProvider } from "@/integrations/bible/types";
import { createEdition, testConnection, updateEdition } from "@/modules/bible/editions-admin";
import {
  attendanceReport, closeSession, confirmAttendance, openSession, operableSlots, renewSession,
} from "@/modules/ebd/service";
import { getAdminEntries, getPublished, saveContent } from "@/modules/content/service";
import { getCurrentPublishedPlan, importCalendar, importReferenceCalendar, publishDraft } from "@/modules/plans/service";
import { markChapter, getMemberProgress } from "@/modules/reading/progress";
import { sendDueReminders } from "@/modules/push/service";
import { hit, reset } from "@/lib/rate-limit";
import { listMemberProgress } from "@/modules/admin/members";
import { findSessionUser, hashToken, sessionCookieName } from "@/modules/accounts/session";

// Integração com o PostgreSQL local; nada aqui fala com serviços externos.
const TAG = `itest2-${Date.now()}`;
const rnd = Math.floor(Math.random() * 2000);
const day = (n: number) => new Date(Date.UTC(2100, 0, 1 + rnd + n)).toISOString().slice(0, 10);
const u: Record<string, { id: string; roles: Role[] }> = {};

async function mk(key: string, roles: Role[]) {
  const row = await db.user.create({ data: { email: `${TAG}-${key}@test.local`, name: `${TAG} ${key}`, passwordHash: await hashPassword("senha-de-teste-123"), roles } });
  u[key] = { id: row.id, roles };
  return row;
}

beforeAll(async () => {
  await mk("admin", ["MEMBER", "ADMIN"]);
  await mk("team9", ["MEMBER", "EBD_TEAM"]);
  await mk("coord", ["MEMBER", "COORDINATOR"]);
  await mk("m1", ["MEMBER"]);
  await mk("m2", ["MEMBER"]);
  await db.ebdAssignment.create({ data: { userId: u.team9.id, slot: "MORNING" } });
});

afterAll(async () => {
  await db.ebdMeeting.deleteMany({ where: { date: { gte: fromDateOnly("2100-01-01") } } });
  await db.dailyContent.deleteMany({ where: { date: { gte: fromDateOnly("2100-01-01") } } });
  await db.bibleEdition.deleteMany({ where: { code: { startsWith: "T9" } } });
  await db.user.deleteMany({ where: { email: { startsWith: TAG } } });
  await db.rateLimitHit.deleteMany({ where: { key: { startsWith: TAG } } });
  await setSetting("registration_open", true);
  setBibleProviderForTests(undefined);
  await db.$disconnect();
});

describe("EBD por QR", () => {
  const D = day(0);
  let s1: { id: string; token: string };

  it("a equipe só opera os horários atribuídos; o administrador opera todos", async () => {
    expect(await operableSlots(u.team9)).toEqual(["MORNING"]);
    expect(await operableSlots(u.admin)).toEqual(["MORNING", "EVENING"]);
    expect(await operableSlots(u.m1)).toEqual([]);
    await expect(openSession(u.team9, { date: D, title: "Estudo", slot: "EVENING", ttlMinutes: 15 })).rejects.toMatchObject({ status: 403 });
    await expect(openSession(u.m1, { date: D, title: "Estudo", slot: "MORNING", ttlMinutes: 15 })).rejects.toMatchObject({ status: 403 });
    s1 = await openSession(u.team9, { date: D, title: "Estudo", slot: "MORNING", ttlMinutes: 15 });
  });

  it("confirma a presença uma vez; repetir devolve a mesma", async () => {
    const a = await confirmAttendance(u.m1.id, s1.token);
    expect(a).toMatchObject({ alreadyRegistered: false });
    expect(a.attendance.slot).toBe("MORNING");
    const b = await confirmAttendance(u.m1.id, s1.token);
    expect(b.alreadyRegistered).toBe(true);
    expect(b.attendance.id).toBe(a.attendance.id);
    expect(await db.ebdAttendance.count({ where: { userId: u.m1.id } })).toBe(1);
  });

  it("bloqueia novos registros com QR válido quando o check-in está pausado", async () => {
    const saved = await db.setting.findUnique({ where: { key: "ebd_checkin_mode" } });
    try {
      await setSetting("ebd_checkin_mode", "disabled");
      await expect(confirmAttendance(u.m2.id, s1.token)).rejects.toMatchObject({ code: "ebd_checkin_unavailable" });
      expect(await db.ebdAttendance.count({ where: { userId: u.m2.id } })).toBe(0);
    } finally {
      if (saved) await setSetting(saved.key, saved.value);
      else await db.setting.deleteMany({ where: { key: "ebd_checkin_mode" } });
    }
  });

  it("QR de outro horário do mesmo encontro não cria segunda presença", async () => {
    const evening = await openSession(u.admin, { date: D, title: "Estudo", slot: "EVENING", ttlMinutes: 15 });
    const r = await confirmAttendance(u.m1.id, evening.token);
    expect(r.alreadyRegistered).toBe(true);
    expect(r.attendance.slot).toBe("MORNING"); // guarda a sessão real da primeira presença
    // Outro membro registra no horário da noite.
    expect((await confirmAttendance(u.m2.id, evening.token)).attendance.slot).toBe("EVENING");
  });

  it("renovar revoga o QR anterior; encerrar e expirar bloqueiam; token desconhecido é recusado", async () => {
    const d2 = day(1);
    const first = await openSession(u.admin, { date: d2, title: "Outro", slot: "MORNING", ttlMinutes: 15 });
    const second = await renewSession(u.admin, first.id);
    expect(second.token).not.toBe(first.token);
    await expect(confirmAttendance(u.m1.id, first.token)).rejects.toMatchObject({ code: "qr_closed", status: 410 });
    await closeSession(u.admin, second.id);
    await expect(confirmAttendance(u.m1.id, second.token)).rejects.toMatchObject({ code: "qr_closed" });
    const d3 = day(2);
    const exp = await openSession(u.admin, { date: d3, title: "Expira", slot: "MORNING", ttlMinutes: 1 });
    await db.ebdSession.update({ where: { id: exp.id }, data: { expiresAt: new Date(Date.now() - 1000) } });
    await expect(confirmAttendance(u.m1.id, exp.token)).rejects.toMatchObject({ code: "qr_expired", status: 410 });
    await expect(confirmAttendance(u.m1.id, "token-que-nao-existe-123456")).rejects.toMatchObject({ code: "qr_unknown", status: 404 });
    expect(await db.ebdAttendance.count({ where: { meeting: { date: fromDateOnly(d3) } } })).toBe(0);
  });

  it("duas confirmações simultâneas geram uma presença só", async () => {
    const d4 = day(3);
    const s = await openSession(u.admin, { date: d4, title: "Corrida", slot: "MORNING", ttlMinutes: 15 });
    const results = await Promise.all([confirmAttendance(u.m2.id, s.token), confirmAttendance(u.m2.id, s.token), confirmAttendance(u.m2.id, s.token)]);
    expect(new Set(results.map((r) => r.attendance.id)).size).toBe(1);
    expect(await db.ebdAttendance.count({ where: { userId: u.m2.id, meeting: { date: fromDateOnly(d4) } } })).toBe(1);
  });

  it("relatório respeita o escopo: equipe 9h só vê 9h; coordenação vê tudo", async () => {
    const q = { from: D, to: D };
    const team = await attendanceReport(u.team9, q);
    expect(team.bySlot.EVENING).toBe(0);
    expect(team.bySlot.MORNING).toBe(1);
    const coord = await attendanceReport(u.coord, q);
    expect(coord.bySlot).toEqual({ MORNING: 1, EVENING: 1 });
    expect(coord.total).toBe(2);
    expect((await attendanceReport(u.admin, { ...q, slot: "EVENING" })).total).toBe(1);
  });

  it("listagem de membros inclui presenças filtradas por turma", async () => {
    const all = await listMemberProgress({ q: TAG, from: D, to: D }, D);
    expect(all.find((r) => r.id === u.m1.id)!.presences).toBe(1);
    const evening = await listMemberProgress({ q: TAG, from: D, to: D, slot: "EVENING" }, D);
    expect(evening.find((r) => r.id === u.m1.id)!.presences).toBe(0);
    expect(evening.find((r) => r.id === u.m2.id)!.presences).toBe(1);
  });
});

describe("conteúdo diário", () => {
  const D = day(10);
  it("rascunho não aparece ao membro; publicar aparece; agendado só depois do horário", async () => {
    await saveContent(u.admin.id, { date: D, kind: "DEVOTIONAL", title: "Título", body: "Texto do devocional", intent: "draft" });
    expect(await getPublished(D, "DEVOTIONAL")).toBeNull();
    expect((await getAdminEntries(D)).DEVOTIONAL.status).toBe("Rascunho");
    await saveContent(u.admin.id, { date: D, kind: "DEVOTIONAL", title: "Título", body: "Texto do devocional", intent: "publish" });
    expect(await getPublished(D, "DEVOTIONAL")).toMatchObject({ title: "Título" });

    await saveContent(u.admin.id, { date: D, kind: "VERSE", title: "Salmos 119:105", body: "Lâmpada para os meus pés", edition: "ARA", intent: "schedule", scheduledAt: new Date(Date.now() + 3600_000).toISOString() });
    expect(await getPublished(D, "VERSE")).toBeNull();
    expect((await getAdminEntries(D)).VERSE.status).toBe("Agendado");
    await db.dailyContent.updateMany({ where: { date: fromDateOnly(D), kind: "VERSE" }, data: { scheduledAt: new Date(Date.now() - 1000) } });
    expect(await getPublished(D, "VERSE")).toMatchObject({ title: "Salmos 119:105", edition: "ARA" });
  });

  it("valida vídeo e agendamento", async () => {
    await expect(saveContent(u.admin.id, { date: D, kind: "VIDEO", title: "V", body: "https://evil.example/x", intent: "publish" })).rejects.toMatchObject({ code: "invalid_video" });
    await saveContent(u.admin.id, { date: D, kind: "VIDEO", title: "V", body: "https://youtu.be/M7lc1UVf-VE", intent: "publish" });
    expect((await getPublished(D, "VIDEO"))!.videoId).toBe("M7lc1UVf-VE");
    await expect(saveContent(u.admin.id, { date: D, kind: "VERSE", title: "x", body: "y", intent: "schedule", scheduledAt: new Date(Date.now() - 5000).toISOString() })).rejects.toMatchObject({ code: "schedule_past" });
  });
});

describe("contas", () => {
  it("isola cookies e sessões do app e portal para mesma conta", async () => {
    const memberToken = `${TAG}-member-token`;
    const adminToken = `${TAG}-admin-token`;
    await db.session.create({ data: { tokenHash: hashToken(memberToken), userId: u.admin.id, expiresAt: new Date(Date.now() + 60_000), surface: "MEMBER" } });
    await db.session.create({ data: { tokenHash: hashToken(adminToken), userId: u.admin.id, expiresAt: new Date(Date.now() + 60_000), surface: "ADMIN" } });

    expect(sessionCookieName("MEMBER")).toBe("acb_session");
    expect(sessionCookieName("ADMIN")).toBe("acb_admin_session");
    expect(await findSessionUser(memberToken, "MEMBER")).toMatchObject({ id: u.admin.id });
    expect(await findSessionUser(adminToken, "ADMIN")).toMatchObject({ id: u.admin.id });
    expect(await findSessionUser(memberToken, "ADMIN")).toBeNull();
    expect(await findSessionUser(adminToken, "MEMBER")).toBeNull();

    await db.session.deleteMany({ where: { tokenHash: hashToken(adminToken) } });
    expect(await findSessionUser(memberToken, "MEMBER")).toMatchObject({ id: u.admin.id });
    expect(await findSessionUser(adminToken, "ADMIN")).toBeNull();
  });

  it("não remove nem desativa o último administrador; promove e rebaixa com auditoria", async () => {
    const onlyAdmins = await db.user.findMany({ where: { roles: { has: "ADMIN" }, isActive: true }, select: { id: true } });
    if (onlyAdmins.length === 1) {
      await expect(setUserRoles(u.admin.id, u.admin.id, { roles: ["MEMBER"] })).rejects.toMatchObject({ code: "last_admin" });
      await expect(setUserActive(u.admin.id, u.admin.id, false)).rejects.toMatchObject({ code: "last_admin" });
    }
    await setUserRoles(u.admin.id, u.m2.id, { roles: ["MEMBER", "EBD_TEAM"], slots: ["EVENING"] });
    expect(await operableSlots({ id: u.m2.id, roles: ["MEMBER", "EBD_TEAM"] })).toEqual(["EVENING"]);
    await setUserRoles(u.admin.id, u.m2.id, { roles: ["MEMBER"] });
    expect((await db.user.findUniqueOrThrow({ where: { id: u.m2.id } })).roles).toEqual(["MEMBER"]);
    expect(await db.ebdAssignment.count({ where: { userId: u.m2.id } })).toBe(1); // assignment antigo permanece mas sem perfil não opera
    expect(await operableSlots({ id: u.m2.id, roles: ["MEMBER"] })).toEqual([]);
    expect(await db.auditLog.count({ where: { actorId: u.admin.id, action: "user.roles" } })).toBeGreaterThanOrEqual(2);
  });

  it("redefinição pelo admin troca a senha e encerra sessões; troca própria exige a senha atual", async () => {
    await db.session.create({ data: { tokenHash: `${TAG}-s1`, userId: u.m1.id, expiresAt: new Date(Date.now() + 1e6) } });
    const { temporaryPassword } = await resetUserPassword(u.admin.id, u.m1.id);
    expect(await db.session.count({ where: { userId: u.m1.id } })).toBe(0);
    const row = await db.user.findUniqueOrThrow({ where: { id: u.m1.id } });
    expect(await verifyPassword(temporaryPassword, row.passwordHash)).toBe(true);
    expect(await verifyPassword("senha-de-teste-123", row.passwordHash)).toBe(false);
    await expect(changeOwnPassword(u.m1.id, "errada", "nova-senha-123")).rejects.toMatchObject({ code: "wrong_password" });
    await changeOwnPassword(u.m1.id, temporaryPassword, "nova-senha-123");
    expect(await verifyPassword("nova-senha-123", (await db.user.findUniqueOrThrow({ where: { id: u.m1.id } })).passwordHash)).toBe(true);
  });

  it("cadastro fechado recusa novas contas", async () => {
    await setSetting("registration_open", false);
    await expect(registerMember({ name: "X", email: `${TAG}-novo@test.local`, password: "senha-forte-123" })).rejects.toMatchObject({ code: "registration_closed", status: 403 });
    await setSetting("registration_open", true);
    const created = await registerMember({ name: "X", email: `${TAG}-novo@test.local`, password: "senha-forte-123" });
    expect(created.roles).toEqual(["MEMBER"]);
  });

  it("limitador compartilhado no banco bloqueia depois do limite", async () => {
    const key = `${TAG}-rl`;
    for (let i = 0; i < 3; i++) expect((await hit(key, 3, 60_000)).allowed).toBe(true);
    const blocked = await hit(key, 3, 60_000);
    expect(blocked.allowed).toBe(false);
    expect(blocked.retryAfterSec).toBeGreaterThan(0);
    await reset(key);
    expect((await hit(key, 3, 60_000)).allowed).toBe(true);
  });
});

describe("catálogo de edições e teste de conexão", () => {
  it("regras de ativação, padrão e cache", async () => {
    await createEdition(u.admin.id, { code: "T9A", name: "Teste", sourceId: "T9A", language: "pt-BR", rightsStatus: "PENDING" });
    await expect(updateEdition(u.admin.id, "T9A", { isActive: true })).rejects.toMatchObject({ code: "rights_pending" });
    await expect(updateEdition(u.admin.id, "T9A", { cacheAllowed: true })).rejects.toMatchObject({ code: "rights_pending" });
    await updateEdition(u.admin.id, "T9A", { rightsStatus: "CONFIRMED" });
    await updateEdition(u.admin.id, "T9A", { isActive: true, cacheAllowed: true });
    const def = await db.bibleEdition.findFirstOrThrow({ where: { isDefault: true } });
    await expect(updateEdition(u.admin.id, def.code, { isActive: false })).rejects.toMatchObject({ code: "default_active" });
    await updateEdition(u.admin.id, "T9A", { rightsStatus: "PENDING" });
    expect(await db.bibleEdition.findUniqueOrThrow({ where: { code: "T9A" } })).toMatchObject({ isActive: false, cacheAllowed: false });
  });

  it("testa a conexão com provedor simulado e com provedor quebrado, sem vazar segredos", async () => {
    const good: BibleProvider = {
      id: "x", simulated: true,
      listBooks: async () => Array.from({ length: 66 }, (_, i) => ({ providerBookId: i + 1, name: "L", chapters: 1 })),
      getChapter: async () => ({ verses: [{ verse: 1, text: "a" }] }),
    };
    setBibleProviderForTests(good);
    const ok = await testConnection(u.admin.id);
    expect(ok).toMatchObject({ ok: true, simulated: true, books: 66 });
    setBibleProviderForTests({ ...good, listBooks: async () => { throw new Error("segredo-token-123"); } });
    const bad = await testConnection(u.admin.id);
    expect(bad.ok).toBe(false);
    expect(JSON.stringify(bad)).not.toContain("segredo-token-123");
    setBibleProviderForTests(null);
    expect((await testConnection(u.admin.id)).code).toBe("not_configured");
  });
});

describe("importação de calendário preserva leituras", () => {
  it("aplica no rascunho, publica e mantém o progresso já registrado", async () => {
    const plan = await db.readingPlan.findFirstOrThrow({ where: { isCurrent: true } });
    const before = await getCurrentPublishedPlan();
    expect(before).not.toBeNull();
    await markChapter(u.m1.id, "2027-01-03", 1, 5);
    const day8 = (days: { date: string; chapters: unknown[] }[]) => days.find((d) => d.date === "2027-01-08")!.chapters.length;
    const published8 = day8(before!.days);

    // Mesmo calendário com Mateus 6 acrescentado em 8/jan.
    const text = before!.days
      .map((d) => [d.date, ...d.chapters.map((c) => c.reference), ...(d.date === "2027-01-08" ? ["Mateus 6"] : [])].join(";"))
      .join("\n");
    await expect(importCalendar(plan.id, { text: text + "\n2027-01-09;Livro Falso 1", mode: "apply" }, u.admin.id)).rejects.toMatchObject({ code: "import_has_errors" });
    const { report } = await importCalendar(plan.id, { text, mode: "apply" }, u.admin.id);
    expect(report.days).toHaveLength(365);
    // Rascunho não é visível ao membro.
    expect(day8((await getCurrentPublishedPlan())!.days)).toBe(published8);
    await publishDraft(plan.id, u.admin.id);
    expect(day8((await getCurrentPublishedPlan())!.days)).toBe(published8 + 1);
    expect((await getMemberProgress(u.m1.id, "2027-01-03"))!.stats.chaptersRead).toBe(1);
    // Restaura o calendário do folheto no plano de desenvolvimento.
    await importReferenceCalendar(plan.id, u.admin.id);
    await publishDraft(plan.id, u.admin.id);
    expect(day8((await getCurrentPublishedPlan())!.days)).toBe(published8);
  });
});

describe("push", () => {
  it("envia uma vez por dia, respeita horário e leitura concluída, marca inscrição expirada", async () => {
    const plan = (await getCurrentPublishedPlan())!;
    const today = plan.days[2].date; // 2027-01-03
    const prevOverride = process.env.CAMPAIGN_TODAY_OVERRIDE;
    process.env.CAMPAIGN_TODAY_OVERRIDE = today;
    const { resetEnvCache } = await import("@/lib/env");
    resetEnvCache();
    try {
      await db.pushPreference.upsert({ where: { userId: u.m2.id }, create: { userId: u.m2.id, enabled: true, time: "07:00" }, update: { enabled: true, time: "07:00" } });
      await db.pushSubscription.create({ data: { userId: u.m2.id, endpoint: `https://push.example/${TAG}-ok`, p256dh: "p256dh-fake-key", auth: "auth-fake" } });
      // O app agenda o próprio lembrete: o servidor não pode mandar outro.
      const app = await db.pushSubscription.create({ data: { userId: u.m2.id, endpoint: `ExponentPushToken[${TAG}]`, p256dh: "", auth: "" } });
      await db.pushDelivery.deleteMany({ where: { userId: u.m2.id } });
      const sent: string[] = [];
      const sender = async (s: { endpoint: string }, payload: string) => { sent.push(s.endpoint + "|" + payload); };
      const at = (h: string) => new Date(`${today}T${h}:00-03:00`);

      expect((await sendDueReminders(at("06:30"), sender)).sent).toBe(0); // antes do horário
      expect((await sendDueReminders(at("12:00"), sender)).sent).toBe(0); // fora da janela de 3h
      const first = await sendDueReminders(at("07:05"), sender);
      expect(first.sent).toBe(1);
      expect(sent).toHaveLength(1);
      await db.pushSubscription.delete({ where: { id: app.id } });
      expect(sent[0]).toContain("Gênesis 5–6 e Mateus 2");
      expect(sent[0]).toContain(`/leitura/${today}`);
      expect((await sendDueReminders(at("07:06"), sender)).sent).toBe(0); // sem repetir

      // Leitura concluída: não envia.
      await db.pushDelivery.deleteMany({ where: { userId: u.m2.id } });
      for (const c of plan.days[2].chapters) await markChapter(u.m2.id, today, c.bookId, c.chapter);
      expect((await sendDueReminders(at("07:10"), sender)).sent).toBe(0);

      // Inscrição expirada (410) é marcada e a entrega não fica reservada.
      await db.readingProgress.deleteMany({ where: { userId: u.m2.id } });
      const gone = async () => { throw Object.assign(new Error("gone"), { statusCode: 410 }); };
      const r = await sendDueReminders(at("07:15"), gone);
      expect(r).toMatchObject({ sent: 0, expired: 1 });
      expect(await db.pushDelivery.count({ where: { userId: u.m2.id } })).toBe(0);
      expect((await db.pushSubscription.findFirstOrThrow({ where: { userId: u.m2.id } })).expiredAt).not.toBeNull();
    } finally {
      if (prevOverride === undefined) delete process.env.CAMPAIGN_TODAY_OVERRIDE;
      else process.env.CAMPAIGN_TODAY_OVERRIDE = prevOverride;
      resetEnvCache();
    }
  });
});
