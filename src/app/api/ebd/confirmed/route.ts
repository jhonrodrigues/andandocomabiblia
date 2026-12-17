import { json, route } from "@/lib/http";
import { requireApiUser } from "@/modules/accounts/guards";
import { publishedLessonFor } from "@/modules/ebd/lessons";
import { myRating } from "@/modules/ebd/ratings";
import { listMyAttendances } from "@/modules/ebd/service";

/** Última presença do membro, com a aula correspondente quando já publicada. */
export const GET = route(async () => {
  const user = await requireApiUser();
  const last = (await listMyAttendances(user.id))[0] ?? null;
  const lesson = last ? await publishedLessonFor(last.meetingId, last.slot) : null;
  const rating = lesson ? await myRating(user.id, lesson.id) : null;
  return json({ last, lesson, rating: rating ? { canRate: rating.canRate, mine: rating.mine } : null });
});
