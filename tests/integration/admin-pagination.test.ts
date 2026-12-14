import { expect, it } from "vitest";
import { db } from "@/lib/db";
import { listUsersPage } from "@/modules/accounts/admin";
import { listMemberProgressPage } from "@/modules/admin/members";

it("alcança os últimos registros das duas listas sem repetir nomes empatados", async () => {
  const tag = `paginacao-${crypto.randomUUID()}`;
  await db.user.createMany({ data: Array.from({ length: 203 }, (_, i) => ({
    name: tag, email: `${tag}-${i}@test.local`, passwordHash: "unused", roles: ["MEMBER"], createdAt: new Date(Date.UTC(2026, 0, 1, 0, i)),
  })) });
  try {
    for (const load of [
      (page: string) => listUsersPage(tag, page),
      (page: string) => listMemberProgressPage({ q: tag }, "2027-01-03", page),
    ]) {
      const pages = await Promise.all(["1", "2", "3", "4", "999"].map((page) => load(page)));
      expect(pages.map(({ rows }) => rows.length)).toEqual([50, 50, 50, 50, 3]);
      expect(new Set(pages.flatMap(({ rows }) => rows.map(({ id }) => id))).size).toBe(203);
      expect(pages[4].pagination).toMatchObject({ total: 203, page: 5, pages: 5 });
    }
    const newest = await db.user.findUniqueOrThrow({ where: { email: `${tag}-202@test.local` } });
    const first = await listMemberProgressPage({ q: tag }, "2027-01-03", "1", "recent");
    const last = await listMemberProgressPage({ q: tag }, "2027-01-03", "5", "oldest");
    expect(first.rows[0].id).toBe(newest.id);
    expect(last.rows.at(-1)?.id).toBe(newest.id);
  } finally {
    await db.user.deleteMany({ where: { name: tag } });
  }
});
