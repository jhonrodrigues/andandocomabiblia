import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { db } from "@/lib/db";
import { hashPassword } from "@/modules/accounts/password";
import { getFreeRead, markFreeRead, unmarkFreeRead } from "@/modules/reading/free-reading";

const tag = `free-reading-${Date.now()}`;
let member: string;
let other: string;

beforeAll(async () => {
  const hash = await hashPassword("test-password-123");
  member = (await db.user.create({ data: { email: `${tag}@test.local`, name: tag, passwordHash: hash } })).id;
  other = (await db.user.create({ data: { email: `other-${tag}@test.local`, name: tag, passwordHash: hash } })).id;
});
afterAll(async () => {
  await db.user.deleteMany({ where: { id: { in: [member, other] } } });
  await db.$disconnect();
});

describe("leitura livre por capítulo", () => {
  it("marca de modo idempotente, persiste, isola contas e permite desfazer", async () => {
    expect(await getFreeRead(member, 43, 3)).toBe(false);
    await markFreeRead(member, 43, 3);
    await markFreeRead(member, 43, 3);
    expect(await getFreeRead(member, 43, 3)).toBe(true);
    expect(await getFreeRead(other, 43, 3)).toBe(false);
    expect(await db.freeChapterRead.count({ where: { userId: member } })).toBe(1);
    await unmarkFreeRead(member, 43, 3);
    expect(await getFreeRead(member, 43, 3)).toBe(false);
  });
  it("rejeita capítulo inválido", async () => {
    await expect(markFreeRead(member, 1, 99)).rejects.toMatchObject({ status: 400 });
  });
});
