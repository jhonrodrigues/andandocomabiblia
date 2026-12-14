import "server-only";
import { z } from "zod";
import { db } from "@/lib/db";
import { visibleLesson } from "./lessons";
import { addDays, todayInCampaignTz } from "@/lib/dates";
import { notFound } from "@/lib/http";
import { awardMedals } from "@/modules/medals/service";
import { deliver, pushConfigured, realSender, type Sender } from "@/modules/push/service";
import { getMemberProgress } from "@/modules/reading/progress";

export const noteSchema = z.object({ body: z.string().max(5000).transform((v) => v.trim()) });

async function assertPublished(lessonId: string) {
  const lesson = await db.ebdLesson.findFirst({ where: { id: lessonId, ...visibleLesson() }, select: { id: true } });
  if (!lesson) throw notFound("Aula");
}

/** Anotação privada do aluno; só é lida pelo próprio dono. */
export async function myNote(userId: string, lessonId: string) {
  const note = await db.ebdLessonNote.findUnique({ where: { lessonId_userId: { lessonId, userId } }, select: { body: true, updatedAt: true } });
  return note ? { body: note.body, updatedAt: note.updatedAt.toISOString() } : null;
}

/** Salva (ou apaga, se vazia) a anotação do aluno numa aula publicada. */
export async function saveNote(userId: string, lessonId: string, body: string) {
  await assertPublished(lessonId);
  if (!body) {
    await db.ebdLessonNote.deleteMany({ where: { lessonId, userId } });
    return null;
  }
  const note = await db.ebdLessonNote.upsert({ where: { lessonId_userId: { lessonId, userId } }, create: { lessonId, userId, body }, update: { body } });
  await awardMedals(userId);
  return note;
}

export async function challengeDone(userId: string, lessonId: string) {
  return !!(await db.ebdChallengeDone.findUnique({ where: { lessonId_userId: { lessonId, userId } }, select: { id: true } }));
}

/** Marca ou desmarca o desafio da aula como cumprido. Só em aula visível que tenha desafio. */
export async function setChallengeDone(userId: string, lessonId: string, done: boolean) {
  const lesson = await db.ebdLesson.findFirst({ where: { id: lessonId, ...visibleLesson(), challenge: { not: null } }, select: { id: true } });
  if (!lesson) throw notFound("Desafio");
  if (done) await db.ebdChallengeDone.upsert({ where: { lessonId_userId: { lessonId, userId } }, create: { lessonId, userId }, update: {} });
  else await db.ebdChallengeDone.deleteMany({ where: { lessonId, userId } });
  await awardMedals(userId);
}

/** Caderno de EBD: as anotações do próprio aluno, aula mais recente primeiro. */
export async function myNotebook(userId: string) {
  const rows = await db.ebdLessonNote.findMany({
    where: { userId },
    include: { lesson: { select: { id: true, title: true, slot: true, meeting: { select: { date: true } } } } },
    orderBy: { lesson: { meeting: { date: "desc" } } },
  });
  return rows.map((n) => ({ lessonId: n.lesson.id, title: n.lesson.title, slot: n.lesson.slot, date: n.lesson.meeting.date.toISOString().slice(0, 10), body: n.body }));
}

export const countNotedLessons = (userId: string) => db.ebdLessonNote.count({ where: { userId } });

/** Leituras do plano na semana da aula (segunda a domingo) com o progresso do aluno. */
export async function weekReadings(userId: string, lessonDate: string, today: string) {
  const progress = await getMemberProgress(userId, today);
  if (!progress) return [];
  const from = addDays(lessonDate, -6);
  return progress.days
    .filter((d) => d.date >= from && d.date <= lessonDate)
    .map((d) => ({ date: d.date, references: d.chapters.map((c) => c.reference), done: d.chapters.filter((c) => c.read).length, total: d.chapters.length }));
}

const REMINDER_TIME = "18:00";
const audience = { expiredAt: null, user: { isActive: true, pushPreference: { enabled: true } } };

function saoPauloClock(now: Date) {
  const parts = new Intl.DateTimeFormat("en-GB", { timeZone: "America/Sao_Paulo", weekday: "short", hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).formatToParts(now);
  const get = (t: string) => parts.find((p) => p.type === t)?.value ?? "";
  return { weekday: get("weekday"), time: `${get("hour")}:${get("minute")}` };
}

/**
 * Sábado a partir das 18h (Brasília): avisa quem tem notificações ligadas sobre a aula publicada de amanhã.
 * Um aviso por encontro (reminderSentAt). Chamado pelo cron a cada minuto.
 * shortcut: entrega no máximo uma vez; se o processo cair no meio, não reenvia. Usar fila se precisar de retomada.
 */
export async function sendEbdReminders(now = new Date(), sender: Sender = realSender) {
  if (sender === realSender && !pushConfigured()) return 0;
  const clock = saoPauloClock(now);
  if (clock.weekday !== "Sat" || clock.time < REMINDER_TIME) return 0;
  const tomorrow = addDays(todayInCampaignTz(now), 1);
  const meeting = await db.ebdMeeting.findFirst({
    where: { date: new Date(`${tomorrow}T00:00:00Z`), reminderSentAt: null, lessons: { some: visibleLesson(now) } },
    include: { lessons: { where: visibleLesson(now), orderBy: { slot: "asc" }, select: { title: true } } },
  });
  if (!meeting) return 0;
  const claim = await db.ebdMeeting.updateMany({ where: { id: meeting.id, reminderSentAt: null }, data: { reminderSentAt: now } });
  if (!claim.count) return 0;
  const titles = [...new Set(meeting.lessons.map((l) => l.title))].join(" · ");
  const subs = await db.pushSubscription.findMany({ where: audience });
  const r = await deliver(subs, JSON.stringify({ title: "Amanhã na EBD", body: `${titles}. Leia o material antes da aula.`.slice(0, 180), url: "/ebd" }), sender);
  return r.ok;
}
