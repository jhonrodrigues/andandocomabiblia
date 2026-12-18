import { randomUUID } from "node:crypto";
import { afterAll, beforeEach, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";

const request = vi.hoisted(() => ({ headers: new Headers() }));
vi.mock("next/headers", () => ({ headers: async () => request.headers, cookies: async () => ({ get: () => undefined, set: () => undefined }) }));

import type { Role } from "@prisma/client";
import { DELETE } from "@/app/api/me/route";
import { db } from "@/lib/db";
import { createSession } from "@/modules/accounts/session";

const ids: string[] = [];
async function member(roles: Role[] = ["MEMBER"]) {
  const id = randomUUID();
  ids.push(id);
  await db.user.create({ data: { id, email: `${id}@test.local`, name: "Excluir", passwordHash: "fixture", roles } });
  const { token } = await createSession(id);
  request.headers.set("authorization", `Bearer ${token}`);
  return id;
}
const remove = (confirm = "EXCLUIR") => DELETE(new NextRequest(`${process.env.APP_URL}/api/me`, { method: "DELETE", body: JSON.stringify({ confirm }) }), {});
const exists = async (id: string) => (await db.user.count({ where: { id } })) === 1;

beforeEach(() => { request.headers = new Headers({ host: new URL(process.env.APP_URL!).host }); });
afterAll(async () => { await db.user.deleteMany({ where: { id: { in: ids } } }); });

it("apaga a conta, os dados e as sessões só de quem pediu", async () => {
  const other = await member();
  await db.freeChapterRead.create({ data: { userId: other, bookId: 1, chapter: 1 } });
  const id = await member();
  await db.freeChapterRead.create({ data: { userId: id, bookId: 1, chapter: 1 } });
  await db.videoComment.create({ data: { userId: id, videoKey: "yt:teste-exclusao", body: "oi" } });
  await db.rateLimitHit.createMany({ data: [{ key: `video-comment:${id}` }, { key: `inpeace:127.0.0.1:${id}@test.local` }] });

  expect((await remove()).status).toBe(200);
  expect(await exists(id)).toBe(false);
  expect(await db.freeChapterRead.count({ where: { userId: id } })).toBe(0);
  expect(await db.videoComment.count({ where: { userId: id } })).toBe(0);
  expect(await db.rateLimitHit.count({ where: { key: { contains: id } } })).toBe(0);
  expect((await remove()).status).toBe(401);
  expect(await db.freeChapterRead.count({ where: { userId: other } })).toBe(1);
});

it("exige sessão e a confirmação escrita", async () => {
  expect((await remove()).status).toBe(401);
  const id = await member();
  expect((await remove("sim")).status).toBeGreaterThanOrEqual(400);
  expect(await exists(id)).toBe(true);
});

it("não apaga conta da equipe", async () => {
  const id = await member(["MEMBER", "PASTOR"]);
  expect((await remove()).status).toBe(409);
  expect(await exists(id)).toBe(true);
});
