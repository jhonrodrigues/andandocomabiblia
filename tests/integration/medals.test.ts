import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { db } from "@/lib/db";
import { fromDateOnly } from "@/lib/dates";
import { syncMedals } from "@/modules/medals/service";

const TAG = `itest-medal-${Date.now()}`;
let userId = "";

beforeAll(async () => {
  userId = (await db.user.create({ data: { email: `${TAG}@test.local`, name: TAG, passwordHash: "x" } })).id;
  await db.devotionalCompletion.createMany({ data: Array.from({ length: 7 }, (_, i) => ({ userId, date: fromDateOnly(`2027-02-0${i + 1}`) })) });
});

afterAll(async () => {
  await db.user.deleteMany({ where: { id: userId } });
  await db.$disconnect();
});

describe("medalhas", () => {
  it("grava uma vez só e não retira depois", async () => {
    expect((await syncMedals(userId)).fresh.map((m) => m.key)).toEqual(["devotional-7"]);
    expect((await syncMedals(userId)).fresh).toEqual([]);
    await db.devotionalCompletion.deleteMany({ where: { userId } });
    await syncMedals(userId);
    expect(await db.userMedal.count({ where: { userId } })).toBe(1);
  });
});
