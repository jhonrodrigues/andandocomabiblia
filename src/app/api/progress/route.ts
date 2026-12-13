import { NextRequest } from "next/server";
import { z } from "zod";
import { json, readJson, route } from "@/lib/http";
import { campaignToday } from "@/lib/campaign";
import { isDateOnly } from "@/lib/dates";
import { requireApiUser } from "@/modules/accounts/guards";
import { awardMedals } from "@/modules/medals/service";
import { getMemberProgress, markChapter, unmarkChapter } from "@/modules/reading/progress";

const body = z.object({
  date: z.string().refine(isDateOnly, "Data inválida"),
  bookId: z.number().int().min(1).max(66),
  chapter: z.number().int().min(1).max(150),
});

/** Progresso do próprio membro autenticado. Não há parâmetro de usuário: a identidade vem da sessão. */
export const GET = route(async () => {
  const user = await requireApiUser();
  const p = await getMemberProgress(user.id, campaignToday());
  return json({
    planId: p?.plan.id ?? null,
    stats: p?.stats ?? { chaptersRead: 0, daysComplete: 0, streak: 0 },
    days: (p?.days ?? []).map(({ date, total, done, complete }) => ({ date, total, done, complete })),
  });
});

export const PUT = route(async (req: NextRequest) => {
  const user = await requireApiUser();
  const b = body.parse(await readJson(req));
  const day = await markChapter(user.id, b.date, b.bookId, b.chapter);
  if (day.complete) await awardMedals(user.id);
  return json({ day });
});

export const DELETE = route(async (req: NextRequest) => {
  const user = await requireApiUser();
  const b = body.parse(await readJson(req));
  return json({ day: await unmarkChapter(user.id, b.date, b.bookId, b.chapter) });
});
