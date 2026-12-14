import "server-only";
import { z } from "zod";
import type { Role } from "@prisma/client";
import { db } from "@/lib/db";
import { visibleLesson } from "./lessons";
import { HttpError, forbidden, notFound } from "@/lib/http";
import { addDays, toDateOnly, todayInCampaignTz } from "@/lib/dates";
import { can } from "@/modules/accounts/permissions";

type Actor = { id: string; roles: Role[] };

export const RATING_WINDOW_DAYS = 7;

export const rateSchema = z.object({
  score: z.number().int().min(1).max(5),
  comment: z.string().trim().max(1000).optional().transform((v) => v || null),
});

/** Situação da avaliação para o aluno: só quem fez check-in no horário da aula, até 7 dias depois. */
async function ratingContext(userId: string, lessonId: string, today: string) {
  const lesson = await db.ebdLesson.findFirst({ where: { id: lessonId, ...visibleLesson() }, include: { meeting: true } });
  if (!lesson) throw notFound("Aula");
  const attended = await db.ebdAttendance.findFirst({ where: { userId, meetingId: lesson.meetingId, session: { slot: lesson.slot } }, select: { id: true } });
  const date = toDateOnly(lesson.meeting.date);
  return { lesson, attended: !!attended, open: today >= date && today <= addDays(date, RATING_WINDOW_DAYS) };
}

export async function myRating(userId: string, lessonId: string, today = todayInCampaignTz()) {
  const ctx = await ratingContext(userId, lessonId, today);
  const mine = await db.ebdLessonRating.findUnique({ where: { lessonId_userId: { lessonId, userId } }, select: { score: true, comment: true } });
  return { canRate: ctx.attended && ctx.open, attended: ctx.attended, mine };
}

export async function rateLesson(userId: string, lessonId: string, input: z.infer<typeof rateSchema>, today = todayInCampaignTz()) {
  const ctx = await ratingContext(userId, lessonId, today);
  if (!ctx.attended) throw new HttpError(403, "rating_not_attended", "Só quem esteve na aula pode avaliá-la.");
  if (!ctx.open) throw new HttpError(409, "rating_closed", `A avaliação fica aberta até ${RATING_WINDOW_DAYS} dias depois da aula.`);
  return db.ebdLessonRating.upsert({
    where: { lessonId_userId: { lessonId, userId } },
    create: { lessonId, userId, ...input },
    update: input,
  });
}

/** Relatório só para a administração: média por professor e comentários identificados. */
export async function ratingsReport(actor: Actor) {
  if (!can(actor.roles, "ebd:ratings")) throw forbidden();
  const rows = await db.ebdLessonRating.findMany({
    include: {
      user: { select: { name: true } },
      lesson: { select: { id: true, title: true, slot: true, teacherId: true, teacher: { select: { name: true } }, meeting: { select: { date: true } } } },
    },
    orderBy: { createdAt: "desc" },
    take: 2000,
  });
  const byLesson = new Map<string, { id: string; title: string; teacher: string; date: string; slot: (typeof rows)[number]["lesson"]["slot"]; total: number; count: number }>();
  for (const r of rows) {
    const l = byLesson.get(r.lesson.id) ?? { id: r.lesson.id, title: r.lesson.title, teacher: r.lesson.teacher?.name ?? "Sem professor", date: toDateOnly(r.lesson.meeting.date), slot: r.lesson.slot, total: 0, count: 0 };
    l.total += r.score;
    l.count++;
    byLesson.set(r.lesson.id, l);
  }
  const byTeacher = new Map<string, { teacher: string; total: number; count: number; lessons: Set<string> }>();
  for (const r of rows) {
    const key = r.lesson.teacherId ?? "none";
    const t = byTeacher.get(key) ?? { teacher: r.lesson.teacher?.name ?? "Sem professor", total: 0, count: 0, lessons: new Set<string>() };
    t.total += r.score;
    t.count++;
    t.lessons.add(r.lesson.id);
    byTeacher.set(key, t);
  }
  return {
    teachers: [...byTeacher.values()]
      .map((t) => ({ teacher: t.teacher, average: Math.round((t.total / t.count) * 10) / 10, ratings: t.count, lessons: t.lessons.size }))
      .sort((a, b) => a.teacher.localeCompare(b.teacher, "pt-BR")),
    lessons: [...byLesson.values()]
      .map(({ total, ...l }) => ({ ...l, average: Math.round((total / l.count) * 10) / 10 }))
      .sort((a, b) => b.date.localeCompare(a.date) || a.slot.localeCompare(b.slot)),
    ratings: rows.slice(0, 200).map((r) => ({
      id: r.id,
      student: r.user.name,
      score: r.score,
      comment: r.comment,
      lesson: r.lesson.title,
      teacher: r.lesson.teacher?.name ?? "Sem professor",
      date: toDateOnly(r.lesson.meeting.date),
      slot: r.lesson.slot,
    })),
  };
}
