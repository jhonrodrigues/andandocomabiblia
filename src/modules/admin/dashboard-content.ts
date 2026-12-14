import "server-only";
import { db } from "@/lib/db";
import { fromDateOnly, toDateOnly } from "@/lib/dates";
import { can } from "@/modules/accounts/permissions";
import { youtubeId } from "@/modules/content/youtube";
import { parseLocalVideoRef } from "@/modules/video/contracts";

export async function dashboardContent(roles: Parameters<typeof can>[0], start: string, end: string) {
  if (!can(roles, "progress:read")) return null;
  if (start > end) return [];
  const published = await db.dailyContent.findMany({
    where: { date: { gte: fromDateOnly(start), lte: fromDateOnly(end) }, kind: { in: ["VIDEO", "DEVOTIONAL"] }, publishedAt: { not: null } },
    select: { date: true, kind: true, publishedTitle: true, publishedBody: true }, orderBy: { date: "asc" },
  });
  const days = new Map<string, { devotional: string | null; video: string | null; key: string | null }>();
  for (const item of published) {
    if (!item.publishedTitle || !item.publishedBody) continue;
    const day = toDateOnly(item.date);
    const row = days.get(day) ?? { devotional: null, video: null, key: null };
    if (item.kind === "DEVOTIONAL") row.devotional = item.publishedTitle;
    else {
      const local = parseLocalVideoRef(item.publishedBody);
      const youtube = youtubeId(item.publishedBody);
      row.key = local ? `local:${local}` : youtube ? `yt:${youtube}` : null;
      row.video = item.publishedTitle;
    }
    days.set(day, row);
  }
  if (!days.size) return [];
  const keys = [...new Set([...days.values()].flatMap((row) => row.key ? [row.key] : []))];
  const videoKey = { in: keys };
  const user = { isActive: true, roles: { has: "MEMBER" as const } };
  const [completed, likes, saves, comments] = await Promise.all([
    db.devotionalCompletion.groupBy({ by: ["date"], where: { user, date: { in: [...days.keys()].map(fromDateOnly) } }, _count: { _all: true } }),
    db.videoLike.groupBy({ by: ["videoKey"], where: { user, videoKey }, _count: { _all: true } }),
    db.videoSave.groupBy({ by: ["videoKey"], where: { user, videoKey }, _count: { _all: true } }),
    db.videoComment.groupBy({ by: ["videoKey", "userId"], where: { user, videoKey, hidden: false }, _count: { _all: true } }),
  ]);
  const completions = new Map(completed.map((row) => [toDateOnly(row.date), row._count._all]));
  const liked = new Map(likes.map((row) => [row.videoKey, row._count._all]));
  const saved = new Map(saves.map((row) => [row.videoKey, row._count._all]));
  const commented = new Map<string, { people: number; total: number }>();
  for (const row of comments) {
    const count = commented.get(row.videoKey) ?? { people: 0, total: 0 };
    count.people++;
    count.total += row._count._all;
    commented.set(row.videoKey, count);
  }
  return [...days].map(([day, { devotional, video, key }]) => ({ day, devotional, video,
    completed: devotional ? completions.get(day) ?? 0 : null,
    likes: key ? liked.get(key) ?? 0 : null,
    saves: key ? saved.get(key) ?? 0 : null,
    commenters: key ? commented.get(key)?.people ?? 0 : null,
    comments: key ? commented.get(key)?.total ?? 0 : null,
  }));
}
