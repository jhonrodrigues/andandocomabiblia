import { z } from "zod";
import { campaignToday } from "@/lib/campaign";
import { json, route } from "@/lib/http";
import { requireApiUser } from "@/modules/accounts/guards";
import { getPublishedLesson, verseRef } from "@/modules/ebd/lessons";
import { myRating } from "@/modules/ebd/ratings";
import { challengeDone, myNote, weekReadings } from "@/modules/ebd/study";

type Ctx = { params: Promise<{ id: string }> };

/** Aula publicada com o estudo do próprio membro. Só campos do aluno: notas da revisão não saem daqui. */
export const GET = route<Ctx>(async (_req, { params }) => {
  const user = await requireApiUser();
  const lesson = await getPublishedLesson(z.string().uuid().parse((await params).id));
  const [rating, note, week, done] = await Promise.all([
    myRating(user.id, lesson.id),
    myNote(user.id, lesson.id),
    weekReadings(user.id, lesson.date, campaignToday()),
    lesson.challenge ? challengeDone(user.id, lesson.id) : false,
  ]);
  return json({
    id: lesson.id,
    title: lesson.title,
    date: lesson.date,
    slot: lesson.slot,
    teacher: lesson.teacher?.name ?? null,
    baseText: lesson.baseText ? { text: lesson.baseText, ref: verseRef(lesson.baseText) } : null,
    keyVerses: lesson.keyVerses.map((text) => ({ text, ref: verseRef(text) })),
    summary: lesson.summary,
    questions: lesson.questions,
    challenge: lesson.challenge,
    memoryVerse: lesson.memoryVerse,
    materials: lesson.materials.map(({ id, kind, label, url, fileName }) => ({ id, kind, label, url, fileName })),
    challengeDone: done,
    week,
    note: note?.body ?? "",
    rating: { canRate: rating.canRate, mine: rating.mine },
  });
});
