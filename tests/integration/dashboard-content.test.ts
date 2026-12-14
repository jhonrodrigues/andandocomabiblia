import { expect, it } from "vitest";
import { db } from "@/lib/db";
import { dashboardContent } from "@/modules/admin/dashboard-content";

it("agrupa pela data publicada e distingue pessoas de comentários", async () => {
  const day = "2091-04-13";
  const date = new Date(day);
  const videoKey = `local:${crypto.randomUUID()}`;
  const user = await db.user.create({ data: { email: `${crypto.randomUUID()}@test.local`, name: "Membro teste", roles: ["MEMBER"], passwordHash: "unused" } });
  try {
    await db.dailyContent.createMany({ data: [
      { date, kind: "DEVOTIONAL", publishedTitle: "Reflexão", publishedBody: "Texto", publishedAt: date },
      { date, kind: "VIDEO", publishedTitle: "Vídeo teste", publishedBody: videoKey, publishedAt: date },
    ] });
    const later = new Date("2091-04-15");
    await db.devotionalCompletion.create({ data: { userId: user.id, date, completedAt: later } });
    await db.videoLike.create({ data: { userId: user.id, videoKey, createdAt: later } });
    await db.videoComment.createMany({ data: ["Um", "Dois"].map((body) => ({ userId: user.id, videoKey, body, createdAt: later })) });
    expect(await dashboardContent(["ADMIN"], day, day)).toEqual([
      expect.objectContaining({ day, devotional: "Reflexão", video: "Vídeo teste", completed: 1, likes: 1, commenters: 1, comments: 2 }),
    ]);
    expect(await dashboardContent(["EBD_TEAM"], day, day)).toBeNull();
  } finally {
    await db.dailyContent.deleteMany({ where: { date } });
    await db.user.delete({ where: { id: user.id } });
  }
});
