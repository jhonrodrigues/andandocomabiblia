import path from "node:path";
import { tmpdir } from "node:os";
import { mkdtemp, stat } from "node:fs/promises";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import type { Role } from "@prisma/client";
import { db } from "@/lib/db";
import { addDays, fromDateOnly } from "@/lib/dates";
import { HttpError } from "@/lib/http";
import { hashPassword } from "@/modules/accounts/password";
import {
  approveLesson, contentSchema, verseHref, deleteLesson, getLessonForPortal, getPublishedLesson, listLessonsForPortal, returnLesson,
  scheduleLesson, submitLesson, updateContent, updateSchedule, withdrawLesson,
} from "@/modules/ebd/lessons";
import { challengeDone, myNote, myNotebook, saveNote, sendEbdReminders, setChallengeDone, weekReadings } from "@/modules/ebd/study";
import { myRating, rateLesson, rateSchema, ratingsReport } from "@/modules/ebd/ratings";
import { addLink, linkSchema, moveMaterial, materialResponse, openMaterial, removeMaterial, uploadMaterial } from "@/modules/ebd/materials";

// Integração com o PostgreSQL local, em domingos distantes para não colidir com dados reais.
const TAG = `itest-lesson-${Date.now()}`;
const BASE = (() => {
  const d = fromDateOnly(`2${String(100 + (Date.now() % 800)).padStart(3, "0")}-01-01`);
  return addDays(d.toISOString().slice(0, 10), (7 - d.getUTCDay()) % 7);
})();
const sunday = (weeks: number) => addDays(BASE, weeks * 7);

type A = { id: string; roles: Role[] };
let admin: A, coord: A, teacher: A, other: A, teamAm: A, teamPm: A, student: A;

async function user(suffix: string, roles: Role[]): Promise<A> {
  const u = await db.user.create({ data: { email: `${TAG}-${suffix}@test.local`, name: `${TAG} ${suffix}`, passwordHash: await hashPassword("senha-de-teste-123"), roles } });
  return { id: u.id, roles };
}

async function expectHttp(p: Promise<unknown>, status: number) {
  const e = await p.then(() => null, (err) => err);
  expect(e).toBeInstanceOf(HttpError);
  expect((e as HttpError).status).toBe(status);
}

const content = (title = "Romanos 8") => contentSchema.parse({ title, baseText: "Romanos 8.1-17", summary: "Esboço", questions: ["Pergunta 1", ""] });

beforeAll(async () => {
  admin = await user("admin", ["MEMBER", "ADMIN"]);
  coord = await user("coord", ["MEMBER", "COORDINATOR"]);
  teacher = await user("teacher", ["MEMBER", "TEACHER"]);
  other = await user("other", ["MEMBER", "TEACHER"]);
  teamAm = await user("team-am", ["MEMBER", "EBD_TEAM"]);
  teamPm = await user("team-pm", ["MEMBER", "EBD_TEAM"]);
  student = await user("student", ["MEMBER"]);
  await db.ebdAssignment.createMany({ data: [{ userId: teamAm.id, slot: "MORNING" }, { userId: teamPm.id, slot: "EVENING" }] });
});

afterAll(async () => {
  await db.ebdMeeting.deleteMany({ where: { date: { gte: fromDateOnly(BASE), lte: fromDateOnly(sunday(20)) } } });
  await db.ebdMeeting.deleteMany({ where: { title: { startsWith: TAG } } });
  await db.auditLog.deleteMany({ where: { actor: { email: { startsWith: TAG } } } });
  await db.user.deleteMany({ where: { email: { startsWith: TAG } } });
  await db.$disconnect();
});

describe("escala", () => {
  it("recusa sábado, recusa quem não é professor e acusa duplicidade com 409", async () => {
    await expectHttp(scheduleLesson(coord, { date: addDays(sunday(0), -1), slot: "MORNING", teacherId: teacher.id, title: "X" }), 400);
    await expectHttp(scheduleLesson(coord, { date: sunday(0), slot: "MORNING", teacherId: student.id, title: "X" }), 400);
    await expectHttp(scheduleLesson(teacher, { date: sunday(0), slot: "MORNING", teacherId: teacher.id, title: "X" }), 403);
    await scheduleLesson(coord, { date: sunday(0), slot: "MORNING", teacherId: teacher.id, title: "Aula 1" });
    await expectHttp(scheduleLesson(admin, { date: sunday(0), slot: "MORNING", teacherId: other.id, title: "Aula 1b" }), 409);
  });

  it("escala só muda em rascunho e antes da data", async () => {
    const l = await scheduleLesson(coord, { date: sunday(1), slot: "EVENING", teacherId: teacher.id, title: "Aula 2" });
    await updateSchedule(coord, l.id, { date: sunday(1), slot: "EVENING", teacherId: other.id, title: "Aula 2" });
    expect((await db.ebdLesson.findUniqueOrThrow({ where: { id: l.id } })).teacherId).toBe(other.id);
    await db.ebdLesson.update({ where: { id: l.id }, data: { status: "IN_REVIEW" } });
    await expectHttp(updateSchedule(coord, l.id, { date: sunday(1), slot: "EVENING", teacherId: teacher.id, title: "Aula 2" }), 409);

    const pastMeeting = await db.ebdMeeting.create({ data: { date: fromDateOnly("2020-01-05"), title: `${TAG} passado` } });
    const past = await db.ebdLesson.create({ data: { meetingId: pastMeeting.id, slot: "MORNING", teacherId: teacher.id, title: "Antiga" } });
    await expectHttp(updateSchedule(coord, past.id, { date: sunday(2), slot: "MORNING", teacherId: teacher.id, title: "Antiga" }), 409);
  });
});

describe("ciclo de vida", () => {
  it("professor edita só a própria aula em rascunho; equipe do horário aprova; outra equipe não", async () => {
    const l = await scheduleLesson(coord, { date: sunday(3), slot: "MORNING", teacherId: teacher.id, title: "Aula 3" });
    await expectHttp(updateContent(other, l.id, content()), 404);
    await updateContent(teacher, l.id, content());
    expect((await db.ebdLesson.findUniqueOrThrow({ where: { id: l.id } })).questions).toEqual(["Pergunta 1"]);

    await submitLesson(teacher, l.id);
    await expectHttp(updateContent(teacher, l.id, content("Mudança")), 409);
    await withdrawLesson(teacher, l.id);
    await updateContent(teacher, l.id, content("Romanos 8 revisado"));
    await submitLesson(teacher, l.id);

    await expectHttp(approveLesson(teamPm, l.id), 404);
    await expectHttp(getPublishedLesson(l.id), 404);
    expect((await listLessonsForPortal(teamAm)).review.map((r) => r.id)).toContain(l.id);
    await approveLesson(teamAm, l.id);
    expect((await getPublishedLesson(l.id)).title).toBe("Romanos 8 revisado");
    await expectHttp(deleteLesson(coord, l.id), 409);
  });

  it("devolver exige observação no schema e tira a aula publicada do aluno", async () => {
    const l = await scheduleLesson(coord, { date: sunday(4), slot: "EVENING", teacherId: teacher.id, title: "Aula 4" });
    await submitLesson(teacher, l.id);
    await approveLesson(teamPm, l.id);
    await returnLesson(teamPm, l.id, "Revisar a referência do slide 3");
    await expectHttp(getPublishedLesson(l.id), 404);
    const row = (await listLessonsForPortal(teacher)).mine.find((r) => r.id === l.id)!;
    expect(row.status).toBe("DRAFT");
    expect(row.reviewNote).toBe("Revisar a referência do slide 3");
    await expectHttp(approveLesson(teamPm, l.id), 409);
  });
});

describe("presença da turma", () => {
  it("professor vê só quem entrou no horário da sua aula", async () => {
    const l = await scheduleLesson(coord, { date: sunday(5), slot: "MORNING", teacherId: teacher.id, title: "Aula 5" });
    const am = await db.ebdSession.create({ data: { meetingId: l.meetingId, slot: "MORNING", token: `${TAG}-am`, expiresAt: new Date() } });
    const pm = await db.ebdSession.create({ data: { meetingId: l.meetingId, slot: "EVENING", token: `${TAG}-pm`, expiresAt: new Date() } });
    await db.ebdAttendance.create({ data: { userId: student.id, meetingId: l.meetingId, sessionId: am.id } });
    await db.ebdAttendance.create({ data: { userId: other.id, meetingId: l.meetingId, sessionId: pm.id } });

    const view = await getLessonForPortal(teacher, l.id);
    expect(view.attendance!.map((a) => a.name)).toEqual([`${TAG} student`]);
    await expectHttp(getLessonForPortal(other, l.id), 404);
    expect((await getLessonForPortal(coord, l.id)).attendance).toBeNull();
  });
});

describe("materiais", () => {
  const streamOf = (bytes: number[]) => new Blob([Uint8Array.from(bytes)]).stream();
  const PDF = [0x25, 0x50, 0x44, 0x46, 0x2d, 0x31, 0x2e, 0x37, 0x0a];

  beforeAll(async () => {
    process.env.VIDEO_STORAGE_DIR = await mkdtemp(path.join(tmpdir(), "acb-ebd-"));
  });

  it("aceita PDF verdadeiro, recusa executável renomeado e esconde material não publicado do membro", async () => {
    const l = await scheduleLesson(coord, { date: sunday(6), slot: "MORNING", teacherId: teacher.id, title: "Aula 6" });
    const pdf = await uploadMaterial(teacher, l.id, "esboco.pdf", streamOf(PDF), null);
    expect(pdf.mime).toBe("application/pdf");
    await expectHttp(uploadMaterial(teacher, l.id, "virus.pdf", streamOf([0x4d, 0x5a, 0x90, 0, 3, 0, 0, 0]), null), 415);
    await expectHttp(uploadMaterial(teacher, l.id, "script.sh", streamOf(PDF), null), 415);
    expect(await db.ebdLessonMaterial.count({ where: { lessonId: l.id } })).toBe(1);

    await expectHttp(openMaterial(pdf.id, null), 404);
    await expectHttp(openMaterial(pdf.id, other), 404);
    expect((await openMaterial(pdf.id, teacher)).id).toBe(pdf.id);

    await submitLesson(teacher, l.id);
    await expectHttp(addLink(teacher, l.id, { label: "Vídeo", url: "https://example.org/v" }), 409);
    await approveLesson(teamAm, l.id);
    const res = await materialResponse(await openMaterial(pdf.id, null));
    expect(res.headers.get("content-type")).toBe("application/pdf");
    expect(res.headers.get("x-content-type-options")).toBe("nosniff");
    expect(new Uint8Array(await res.arrayBuffer())).toEqual(Uint8Array.from(PDF));
  });

  it("limita a 10 materiais por aula e remove o arquivo do disco", async () => {
    const l = await scheduleLesson(coord, { date: sunday(7), slot: "MORNING", teacherId: teacher.id, title: "Aula 7" });
    const file = await uploadMaterial(teacher, l.id, "slide.pdf", streamOf(PDF), null);
    for (let i = 0; i < 9; i++) await addLink(teacher, l.id, { label: `Link ${i}`, url: `https://example.org/${i}` });
    await expectHttp(addLink(teacher, l.id, { label: "Demais", url: "https://example.org/x" }), 409);
    await removeMaterial(teacher, file.id);
    await expect(stat(path.join(process.env.VIDEO_STORAGE_DIR!, "ebd", file.id))).rejects.toThrow();
    expect(linkSchema.safeParse({ label: "x", url: "http://example.org" }).success).toBe(false);
  });
});

describe("avaliação do professor", () => {
  it("só quem esteve no horário avalia, até 7 dias; reenviar atualiza; só admin lê", async () => {
    const date = sunday(8);
    const l = await scheduleLesson(coord, { date, slot: "EVENING", teacherId: teacher.id, title: "Aula 8" });
    await submitLesson(teacher, l.id);
    await approveLesson(teamPm, l.id);
    const am = await db.ebdSession.create({ data: { meetingId: l.meetingId, slot: "MORNING", token: `${TAG}-r-am`, expiresAt: new Date() } });
    const pm = await db.ebdSession.create({ data: { meetingId: l.meetingId, slot: "EVENING", token: `${TAG}-r-pm`, expiresAt: new Date() } });
    await db.ebdAttendance.create({ data: { userId: student.id, meetingId: l.meetingId, sessionId: pm.id } });
    await db.ebdAttendance.create({ data: { userId: other.id, meetingId: l.meetingId, sessionId: am.id } });

    await expectHttp(rateLesson(other.id, l.id, rateSchema.parse({ score: 5 }), date), 403);
    await expectHttp(rateLesson(student.id, l.id, rateSchema.parse({ score: 5 }), addDays(date, 8)), 409);
    expect(rateSchema.safeParse({ score: 6 }).success).toBe(false);
    await rateLesson(student.id, l.id, rateSchema.parse({ score: 3, comment: "Boa" }), date);
    await rateLesson(student.id, l.id, rateSchema.parse({ score: 4, comment: "Muito boa" }), addDays(date, 7));
    expect((await myRating(student.id, l.id, date)).mine).toEqual({ score: 4, comment: "Muito boa" });
    expect((await myRating(other.id, l.id, date)).canRate).toBe(false);

    await expectHttp(ratingsReport(teacher), 403);
    await expectHttp(ratingsReport(coord), 403);
    const report = await ratingsReport(admin);
    expect(report.teachers.find((t) => t.teacher === `${TAG} teacher`)).toMatchObject({ average: 4, ratings: 1 });
    expect(report.ratings.find((r) => r.lesson === "Aula 8")).toMatchObject({ student: `${TAG} student`, comment: "Muito boa" });
  });

  it("texto-base vira link do leitor quando reconhecido", () => {
    expect(verseHref("Romanos 8")).toBe("/biblia/ler/Rom/8?modo=livre");
    expect(verseHref("Romanos 8.1-17")).toBe("/biblia/ler/Rom/8?modo=livre#versiculo-1");
    expect(verseHref("João 3:16")).toBe("/biblia/ler/John/3?modo=livre#versiculo-16");
    expect(verseHref("Tema livre")).toBeNull();
  });
});

describe("estudo do aluno", () => {
  it("anotação é do próprio aluno, só em aula publicada, e vazia apaga", async () => {
    const l = await scheduleLesson(coord, { date: sunday(9), slot: "MORNING", teacherId: teacher.id, title: "Aula 9" });
    await expectHttp(saveNote(student.id, l.id, "rascunho"), 404);
    await submitLesson(teacher, l.id);
    await approveLesson(teamAm, l.id);
    await saveNote(student.id, l.id, "Minha reflexão");
    expect((await myNote(student.id, l.id))?.body).toBe("Minha reflexão");
    expect(await myNote(other.id, l.id)).toBeNull();
    expect(await db.userMedal.findFirst({ where: { userId: student.id, key: "study-1" } })).not.toBeNull();
    await returnLesson(teamAm, l.id, "Ajustar");
    await expectHttp(deleteLesson(coord, l.id), 409); // a anotação do aluno protege a aula
    await submitLesson(teacher, l.id);
    await approveLesson(teamAm, l.id);
    await saveNote(student.id, l.id, "");
    expect(await myNote(student.id, l.id)).toBeNull();
  });

  it("leituras da semana vão de segunda ao domingo da aula", async () => {
    const week = await weekReadings(student.id, "2027-01-10", "2027-01-10");
    expect(week.map((d) => d.date)).toEqual(["2027-01-04", "2027-01-05", "2027-01-06", "2027-01-07", "2027-01-08", "2027-01-09", "2027-01-10"]);
    expect(week[0]).toMatchObject({ done: 0 });
  });

  it("lembrete de sábado sai uma vez, às 18h, só com aula publicada amanhã", async () => {
    const date = sunday(10);
    const l = await scheduleLesson(coord, { date, slot: "MORNING", teacherId: teacher.id, title: "Aula 10" });
    const sat = (hhmm: string) => new Date(`${addDays(date, -1)}T${hhmm}:00-03:00`);
    const sent: string[] = [];
    const sender = async (_s: unknown, payload: string) => void sent.push(payload);
    await db.pushPreference.create({ data: { userId: student.id, enabled: true } });
    await db.pushSubscription.create({ data: { userId: student.id, endpoint: `https://push.example/${TAG}`, p256dh: "k", auth: "a" } });

    expect(await sendEbdReminders(sat("18:30"), sender)).toBe(0); // ainda em rascunho
    await submitLesson(teacher, l.id);
    await approveLesson(teamAm, l.id);
    expect(await sendEbdReminders(sat("17:59"), sender)).toBe(0);
    expect(await sendEbdReminders(new Date(`${date}T18:30:00-03:00`), sender)).toBe(0); // domingo
    await sendEbdReminders(sat("18:00"), sender);
    await sendEbdReminders(sat("18:01"), sender);
    expect(sent.filter((p) => p.includes("Aula 10"))).toHaveLength(1);
    expect(JSON.parse(sent.find((p) => p.includes("Aula 10"))!)).toMatchObject({ title: "Amanhã na EBD", url: "/ebd" });
  });
});

describe("itens complementares", () => {
  it("publicação agendada só aparece ao aluno na hora marcada; data passada publica na hora", async () => {
    const l = await scheduleLesson(coord, { date: sunday(11), slot: "MORNING", teacherId: teacher.id, title: "Aula 11" });
    await submitLesson(teacher, l.id);
    await approveLesson(teamAm, l.id, "2999-01-01T08:00");
    await expectHttp(getPublishedLesson(l.id), 404);
    expect((await listLessonsForPortal(teacher)).mine.find((r) => r.id === l.id)!.publishAt).not.toBeNull();
    await db.ebdLesson.update({ where: { id: l.id }, data: { publishedAt: new Date(Date.now() - 1000) } });
    expect((await getPublishedLesson(l.id)).id).toBe(l.id);

    const l2 = await scheduleLesson(coord, { date: sunday(11), slot: "EVENING", teacherId: teacher.id, title: "Aula 11b" });
    await submitLesson(teacher, l2.id);
    await approveLesson(teamPm, l2.id, "2020-01-01T08:00");
    expect((await getPublishedLesson(l2.id)).id).toBe(l2.id);
  });

  it("desafio, versículos-chave e caderno do aluno", async () => {
    const l = await scheduleLesson(coord, { date: sunday(12), slot: "MORNING", teacherId: teacher.id, title: "Aula 12" });
    await updateContent(teacher, l.id, contentSchema.parse({ title: "Aula 12", keyVerses: ["Romanos 8.28", " "], challenge: "Ligar para alguém", memoryVerse: "Rm 8.28" }));
    await expectHttp(setChallengeDone(student.id, l.id, true), 404); // ainda não publicada
    await submitLesson(teacher, l.id);
    await approveLesson(teamAm, l.id);
    const view = await getPublishedLesson(l.id);
    expect(view.keyVerses).toEqual(["Romanos 8.28"]);
    expect(view.challenge).toBe("Ligar para alguém");
    await setChallengeDone(student.id, l.id, true);
    expect(await challengeDone(student.id, l.id)).toBe(true);
    expect(await db.userMedal.findFirst({ where: { userId: student.id, key: "challenge-1" } })).not.toBeNull();
    await setChallengeDone(student.id, l.id, false);
    expect(await challengeDone(student.id, l.id)).toBe(false);

    await saveNote(student.id, l.id, "Nota do caderno");
    const book = await myNotebook(student.id);
    expect(book.find((n) => n.lessonId === l.id)).toMatchObject({ title: "Aula 12", body: "Nota do caderno" });
    expect((await myNotebook(other.id)).some((n) => n.lessonId === l.id)).toBe(false);
  });

  it("reordena materiais e o relatório mostra a média por aula", async () => {
    const l = await scheduleLesson(coord, { date: sunday(13), slot: "MORNING", teacherId: teacher.id, title: "Aula 13" });
    const a = await addLink(teacher, l.id, { label: "A", url: "https://example.org/a" });
    const b = await addLink(teacher, l.id, { label: "B", url: "https://example.org/b" });
    await moveMaterial(teacher, b.id, "up");
    await moveMaterial(teacher, b.id, "up"); // já no topo: nada muda
    const order = await db.ebdLessonMaterial.findMany({ where: { lessonId: l.id }, orderBy: { position: "asc" }, select: { id: true } });
    expect(order.map((m) => m.id)).toEqual([b.id, a.id]);
    await expectHttp(moveMaterial(other, a.id, "down"), 403);

    const report = await ratingsReport(admin);
    expect(report.lessons.find((x) => x.title === "Aula 8")).toMatchObject({ average: 4, count: 1 });
  });
});
