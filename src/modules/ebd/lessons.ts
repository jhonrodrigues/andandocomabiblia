import "server-only";
import { z } from "zod";
import { Prisma, type EbdLesson, type EbdLessonStatus, type EbdSlot, type Role } from "@prisma/client";
import { db } from "@/lib/db";
import { HttpError, badRequest, forbidden, notFound } from "@/lib/http";
import { fromDateOnly, isDateOnly, toDateOnly, todayInCampaignTz } from "@/lib/dates";
import { adminPagination } from "@/modules/admin/pagination";
import { parseChapterLine } from "@/modules/bible/canon";
import { readerHref } from "@/modules/reading/links";
import { can } from "@/modules/accounts/permissions";
import { deliver, pushConfigured, realSender, type Sender } from "@/modules/push/service";
import { operableSlots } from "./service";

type Actor = { id: string; roles: Role[] };

export const MAX_QUESTIONS = 10;

const dateField = z.string().refine(isDateOnly, "Data inválida");
const slotField = z.enum(["MORNING", "EVENING"]);
const titleField = z.string().trim().min(1, "Informe o tema da aula.").max(120);

export const scheduleSchema = z.object({ date: dateField, slot: slotField, teacherId: z.string().uuid(), title: titleField });

export const contentSchema = z.object({
  title: titleField,
  baseText: z.string().trim().max(120).optional().transform((v) => v || null),
  summary: z.string().trim().max(8000).optional().transform((v) => v || null),
  questions: z.array(z.string().trim().max(300)).max(MAX_QUESTIONS).default([]).transform((q) => q.filter(Boolean)),
  keyVerses: z.array(z.string().trim().max(60)).max(MAX_QUESTIONS).default([]).transform((q) => q.filter(Boolean)),
  challenge: z.string().trim().max(1000).optional().transform((v) => v || null),
  memoryVerse: z.string().trim().max(400).optional().transform((v) => v || null),
});

// "AAAA-MM-DDTHH:mm" no horário de Brasília; ausente publica na hora.
export const approveSchema = z.object({ publishAt: z.string().regex(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/).optional() });

/** Aula visível ao aluno: aprovada e com horário de publicação já alcançado. */
export const visibleLesson = (now = new Date()) => ({ status: "PUBLISHED" as const, publishedAt: { lte: now } });
export const isVisible = (l: { status: EbdLessonStatus; publishedAt: Date | null }, now = new Date()) => l.status === "PUBLISHED" && !!l.publishedAt && l.publishedAt <= now;

export const returnSchema = z.object({ note: z.string().trim().min(1, "Escreva o que precisa ser ajustado.").max(500) });

const conflict = (code: string, message: string) => new HttpError(409, code, message);

// ───────── Acesso ─────────

export interface LessonAccess {
  isTeacher: boolean;
  canEdit: boolean;
  canReview: boolean;
  canSchedule: boolean;
}

export async function lessonAccess(actor: Actor, lesson: Pick<EbdLesson, "teacherId" | "slot" | "status">): Promise<LessonAccess> {
  const isTeacher = can(actor.roles, "ebd:teach") && lesson.teacherId === actor.id;
  const canReview = can(actor.roles, "ebd:manage") && (await operableSlots(actor)).includes(lesson.slot);
  return {
    isTeacher,
    canEdit: canReview || (isTeacher && lesson.status === "DRAFT"),
    canReview,
    canSchedule: can(actor.roles, "ebd:schedule"),
  };
}

async function loadLesson(id: string) {
  const lesson = await db.ebdLesson.findUnique({ where: { id }, include: { meeting: true } });
  if (!lesson) throw notFound("Aula");
  return lesson;
}

/** Carrega a aula se o ator tiver alguma relação com ela; senão 404 (não revela a existência). */
async function loadVisible(actor: Actor, id: string) {
  const lesson = await loadLesson(id);
  const access = await lessonAccess(actor, lesson);
  if (!access.isTeacher && !access.canReview && !access.canSchedule) throw notFound("Aula");
  return { lesson, access };
}

const audit = (actorId: string, action: string, lessonId: string, meta?: Prisma.InputJsonValue) =>
  db.auditLog.create({ data: { actorId, action: `ebd.lesson.${action}`, entity: "EbdLesson", entityId: lessonId, meta } });

// ───────── Avisos ─────────

/** Avisa por push os aparelhos ativos das pessoas indicadas. Nunca falha a operação que chamou. */
export async function notifyUsers(userIds: string[], message: { title: string; body: string; url: string }, sender: Sender = realSender) {
  if (!userIds.length || (sender === realSender && !pushConfigured())) return;
  try {
    const subs = await db.pushSubscription.findMany({ where: { userId: { in: userIds }, expiredAt: null, user: { isActive: true } } });
    await deliver(subs, JSON.stringify(message), sender);
  } catch (e) {
    console.error("[ebd] aviso de aula não enviado", e instanceof Error ? e.message : "desconhecido");
  }
}

async function reviewersOf(slot: EbdSlot) {
  const rows = await db.ebdAssignment.findMany({ where: { slot, user: { isActive: true, roles: { has: "EBD_TEAM" } } }, select: { userId: true } });
  return rows.map((r) => r.userId);
}

// ───────── Escala ─────────

async function assertTeacher(teacherId: string) {
  const t = await db.user.findUnique({ where: { id: teacherId }, select: { isActive: true, roles: true } });
  if (!t || !t.isActive || !t.roles.includes("TEACHER")) throw badRequest("Escolha um professor ativo.", "invalid_teacher");
}

function assertSunday(date: string) {
  if (fromDateOnly(date).getUTCDay() !== 0) throw badRequest("A aula deve ser num domingo.", "not_sunday");
}

export async function scheduleLesson(actor: Actor, input: z.infer<typeof scheduleSchema>) {
  if (!can(actor.roles, "ebd:schedule")) throw forbidden();
  assertSunday(input.date);
  await assertTeacher(input.teacherId);
  try {
    return await db.$transaction(async (tx) => {
      const date = fromDateOnly(input.date);
      // O título do encontro só é definido na criação; o QR continua usando-o.
      const meeting = await tx.ebdMeeting.upsert({ where: { date }, create: { date, title: input.title }, update: {} });
      const lesson = await tx.ebdLesson.create({ data: { meetingId: meeting.id, slot: input.slot, teacherId: input.teacherId, title: input.title } });
      await tx.auditLog.create({ data: { actorId: actor.id, action: "ebd.lesson.schedule", entity: "EbdLesson", entityId: lesson.id, meta: input } });
      return lesson;
    });
  } catch (e) {
    if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === "P2002") throw conflict("lesson_exists", "Já existe uma aula neste domingo e horário.");
    throw e;
  }
}

/** Escala só muda em rascunho e até a data da aula: depois, quem está na escala é quem deu a aula. */
export async function updateSchedule(actor: Actor, id: string, input: z.infer<typeof scheduleSchema>) {
  if (!can(actor.roles, "ebd:schedule")) throw forbidden();
  const lesson = await loadLesson(id);
  if (lesson.status !== "DRAFT") throw conflict("lesson_locked", "Só é possível mudar a escala de uma aula em rascunho.");
  if (toDateOnly(lesson.meeting.date) < todayInCampaignTz()) throw conflict("lesson_past", "A aula já aconteceu; a escala não pode mais mudar.");
  assertSunday(input.date);
  await assertTeacher(input.teacherId);
  try {
    return await db.$transaction(async (tx) => {
      const date = fromDateOnly(input.date);
      const meeting = await tx.ebdMeeting.upsert({ where: { date }, create: { date, title: input.title }, update: {} });
      const saved = await tx.ebdLesson.update({ where: { id }, data: { meetingId: meeting.id, slot: input.slot, teacherId: input.teacherId, title: input.title } });
      await tx.auditLog.create({ data: { actorId: actor.id, action: "ebd.lesson.reschedule", entity: "EbdLesson", entityId: id, meta: input } });
      return saved;
    });
  } catch (e) {
    if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === "P2002") throw conflict("lesson_exists", "Já existe uma aula neste domingo e horário.");
    throw e;
  }
}

/** Exclui uma aula ainda não publicada. Devolve os ids dos arquivos para a camada de materiais apagar do disco. */
export async function deleteLesson(actor: Actor, id: string): Promise<string[]> {
  if (!can(actor.roles, "ebd:schedule")) throw forbidden();
  const lesson = await loadLesson(id);
  if (lesson.status === "PUBLISHED") throw conflict("lesson_published", "Aula publicada não pode ser excluída. Devolva-a para rascunho antes.");
  // Anotações e avaliações são dados dos alunos: aula que já os tem (ou já aconteceu) não é excluída.
  const [notes, ratings] = await Promise.all([db.ebdLessonNote.count({ where: { lessonId: id } }), db.ebdLessonRating.count({ where: { lessonId: id } })]);
  if (notes || ratings || toDateOnly(lesson.meeting.date) < todayInCampaignTz()) {
    throw conflict("lesson_has_history", "Esta aula já tem histórico de alunos e não pode ser excluída.");
  }
  const files = await db.ebdLessonMaterial.findMany({ where: { lessonId: id, kind: "FILE" }, select: { id: true } });
  await db.$transaction([db.ebdLesson.delete({ where: { id } }), audit(actor.id, "delete", id)]);
  return files.map((f) => f.id);
}

// ───────── Conteúdo e ciclo de vida ─────────

export async function updateContent(actor: Actor, id: string, input: z.infer<typeof contentSchema>) {
  const { lesson, access } = await loadVisible(actor, id);
  if (!access.canEdit) {
    if (access.isTeacher) throw conflict("lesson_locked", "A aula já foi enviada. Retire-a da revisão para editar.");
    throw forbidden();
  }
  // Só grava se o status não mudou desde a checagem (ex.: envio para revisão em paralelo).
  const { count } = await db.ebdLesson.updateMany({ where: { id: lesson.id, status: lesson.status }, data: input });
  if (!count) throw conflict("lesson_status", "A aula mudou de situação. Atualize a página.");
  await audit(actor.id, "edit", id);
}

/** Muda o status só se ele ainda for o esperado (evita corrida entre duas pessoas). */
async function transition(id: string, from: EbdLessonStatus[], data: Prisma.EbdLessonUncheckedUpdateManyInput) {
  const { count } = await db.ebdLesson.updateMany({ where: { id, status: { in: from } }, data });
  if (!count) throw conflict("lesson_status", "A aula mudou de situação. Atualize a página.");
}

export async function submitLesson(actor: Actor, id: string) {
  const { lesson, access } = await loadVisible(actor, id);
  if (!access.isTeacher) throw forbidden();
  await transition(id, ["DRAFT"], { status: "IN_REVIEW", submittedAt: new Date(), reviewNote: null });
  await audit(actor.id, "submit", id);
  await notifyUsers(await reviewersOf(lesson.slot), { title: "Aula para revisar", body: `${lesson.title} · aprove no portal, em Aulas.`, url: "/ebd" });
}

export async function withdrawLesson(actor: Actor, id: string) {
  const { access } = await loadVisible(actor, id);
  if (!access.isTeacher) throw forbidden();
  await transition(id, ["IN_REVIEW"], { status: "DRAFT" });
  await audit(actor.id, "withdraw", id);
}

export async function approveLesson(actor: Actor, id: string, publishAt?: string) {
  const { lesson, access } = await loadVisible(actor, id);
  if (!access.canReview) throw forbidden();
  const now = new Date();
  const at = publishAt ? new Date(`${publishAt}:00-03:00`) : now;
  if (Number.isNaN(at.getTime())) throw badRequest("Data de publicação inválida.", "invalid_publish_at");
  const when = at > now ? at : now;
  await transition(id, ["IN_REVIEW"], { status: "PUBLISHED", publishedAt: when, publishedById: actor.id, reviewNote: null });
  await audit(actor.id, "approve", id, { publishAt: when.toISOString() });
  const body = when > now
    ? `${lesson.title} foi aprovada e aparece para os alunos em ${when.toLocaleString("pt-BR", { timeZone: "America/Sao_Paulo", dateStyle: "short", timeStyle: "short" })}.`
    : `${lesson.title} já está disponível para os alunos.`;
  if (lesson.teacherId) await notifyUsers([lesson.teacherId], { title: "Aula aprovada", body, url: "/ebd" });
}

export async function returnLesson(actor: Actor, id: string, note: string) {
  const { lesson, access } = await loadVisible(actor, id);
  if (!access.canReview) throw forbidden();
  await transition(id, ["IN_REVIEW", "PUBLISHED"], { status: "DRAFT", reviewNote: note, publishedAt: null, publishedById: null });
  await audit(actor.id, "return", id, { note });
  if (lesson.teacherId) await notifyUsers([lesson.teacherId], { title: "Aula devolvida para ajustes", body: note.slice(0, 140), url: "/ebd" });
}

// ───────── Portal ─────────

const portalInclude = { meeting: true, teacher: { select: { id: true, name: true } }, _count: { select: { materials: true } } } as const;
type PortalRow = Prisma.EbdLessonGetPayload<{ include: typeof portalInclude }>;

export interface LessonRow {
  id: string;
  date: string;
  slot: EbdSlot;
  title: string;
  status: EbdLessonStatus;
  teacher: string | null;
  materials: number;
  reviewNote: string | null;
  publishAt: string | null; // publicação agendada ainda no futuro
}

const toRow = (l: PortalRow): LessonRow => ({
  id: l.id,
  date: toDateOnly(l.meeting.date),
  slot: l.slot,
  title: l.title,
  status: l.status,
  teacher: l.teacher?.name ?? null,
  materials: l._count.materials,
  reviewNote: l.reviewNote,
  publishAt: l.status === "PUBLISHED" && l.publishedAt && l.publishedAt > new Date() ? l.publishedAt.toISOString() : null,
});

const byDate = [{ meeting: { date: "desc" as const } }, { slot: "asc" as const }];

export async function listLessonsForPortal(actor: Actor) {
  const slots = can(actor.roles, "ebd:manage") ? await operableSlots(actor) : [];
  const [mine, review, schedule] = await Promise.all([
    can(actor.roles, "ebd:teach") ? db.ebdLesson.findMany({ where: { teacherId: actor.id }, include: portalInclude, orderBy: byDate, take: 60 }) : [],
    slots.length ? db.ebdLesson.findMany({ where: { status: "IN_REVIEW", slot: { in: slots } }, include: portalInclude, orderBy: { submittedAt: "asc" } }) : [],
    can(actor.roles, "ebd:schedule") || slots.length
      ? db.ebdLesson.findMany({
          where: can(actor.roles, "ebd:schedule") ? {} : { slot: { in: slots } },
          include: portalInclude,
          orderBy: byDate,
          take: 60,
        })
      : [],
  ]);
  return { mine: mine.map(toRow), review: review.map(toRow), schedule: schedule.map(toRow) };
}

export async function listTeachers() {
  return db.user.findMany({ where: { isActive: true, roles: { has: "TEACHER" } }, select: { id: true, name: true }, orderBy: { name: "asc" } });
}

/** Presença da turma: quem fez check-in no encontro da aula, em sessão do mesmo horário. */
async function classAttendance(lesson: Pick<EbdLesson, "meetingId" | "slot">) {
  const rows = await db.ebdAttendance.findMany({
    where: { meetingId: lesson.meetingId, session: { slot: lesson.slot } },
    include: { user: { select: { name: true } } },
    orderBy: { checkedInAt: "asc" },
  });
  return rows.map((r) => ({ id: r.id, name: r.user.name, checkedInAt: r.checkedInAt.toISOString() }));
}

export async function getLessonForPortal(actor: Actor, id: string) {
  const { lesson, access } = await loadVisible(actor, id);
  const [full, attendance] = await Promise.all([
    db.ebdLesson.findUniqueOrThrow({
      where: { id },
      include: { teacher: { select: { id: true, name: true } }, materials: { orderBy: [{ position: "asc" }, { createdAt: "asc" }] } },
    }),
    access.isTeacher || access.canReview ? classAttendance(lesson) : Promise.resolve(null),
  ]);
  return { lesson: { ...full, date: toDateOnly(lesson.meeting.date) }, access, attendance };
}

// ───────── Membro ─────────

const memberInclude = {
  meeting: true,
  teacher: { select: { name: true } },
  materials: { orderBy: [{ position: "asc" }, { createdAt: "asc" }] },
} satisfies Prisma.EbdLessonInclude;

/** Aula publicada para o membro; qualquer outro status é 404. */
export async function getPublishedLesson(id: string) {
  const lesson = await db.ebdLesson.findFirst({ where: { id, ...visibleLesson() }, include: memberInclude });
  if (!lesson) throw notFound("Aula");
  return { ...lesson, date: toDateOnly(lesson.meeting.date) };
}

/** Aulas de um encontro, com o essencial para o cartão do domingo (sem materiais de aula não publicada). */
export async function lessonsForMeeting(meetingId: string) {
  const rows = await db.ebdLesson.findMany({ where: { meetingId }, include: { teacher: { select: { name: true } } }, orderBy: { slot: "asc" } });
  return rows.map((l) => {
    const published = isVisible(l);
    return { id: l.id, slot: l.slot, title: l.title, teacher: l.teacher?.name ?? null, baseText: published ? l.baseText : null, published };
  });
}

export async function publishedLessonFor(meetingId: string, slot: EbdSlot) {
  return db.ebdLesson.findFirst({ where: { meetingId, slot, ...visibleLesson() }, select: { id: true, title: true } });
}

export async function listPublishedLessons(page: unknown) {
  const where = visibleLesson();
  const pagination = adminPagination(await db.ebdLesson.count({ where }), page);
  const rows = await db.ebdLesson.findMany({
    where,
    include: { meeting: true, teacher: { select: { name: true } } },
    orderBy: byDate,
    skip: pagination.skip,
    take: pagination.pageSize,
  });
  return {
    pagination,
    rows: rows.map((l) => ({ id: l.id, date: toDateOnly(l.meeting.date), slot: l.slot, title: l.title, teacher: l.teacher?.name ?? null, baseText: l.baseText })),
  };
}

/**
 * Link do leitor para uma referência: "Romanos 8.28" abre no versículo 28; "Romanos 8.1-17" no versículo 1;
 * "Romanos 8" no capítulo. Null se o livro/capítulo não for reconhecido.
 */
export function verseRef(text: string | null): { bookId: number; chapter: number; verse: number | null } | null {
  const m = text?.trim().match(/^(.+?\s+\d{1,3})(?:\s*[.:,]\s*(\d{1,3}).*)?$/);
  const ref = m ? parseChapterLine(m[1])?.[0] : null;
  return ref ? { bookId: ref.bookId, chapter: ref.chapter, verse: m?.[2] ? Number(m[2]) : null } : null;
}

export function verseHref(text: string | null): string | null {
  const ref = verseRef(text);
  return ref ? readerHref({ ...ref, mode: "livre" }) : null;
}
