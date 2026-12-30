import { randomUUID } from "node:crypto";
import { afterAll, beforeAll, beforeEach, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";

const request = vi.hoisted(() => ({ headers: new Headers() }));
vi.mock("next/headers", () => ({ headers: async () => request.headers, cookies: async () => ({ get: () => undefined, set: () => undefined }) }));

import { db } from "@/lib/db";
import { createSession } from "@/modules/accounts/session";
import { GET as community } from "@/app/api/community/route";
import { GET as daily } from "@/app/api/daily/route";
import { GET as dailyHistory } from "@/app/api/daily/history/route";
import { GET as ebd } from "@/app/api/ebd/route";
import { GET as confirmed } from "@/app/api/ebd/confirmed/route";
import { GET as lessons } from "@/app/api/ebd/lessons/route";
import { GET as lesson } from "@/app/api/ebd/lessons/[id]/route";
import { GET as notebook } from "@/app/api/ebd/notebook/route";
import { GET as medals } from "@/app/api/medals/route";
import { GET as read } from "@/app/api/reader/read/route";
import { GET as savedVideos } from "@/app/api/video-social/save/route";

const [id, otherId] = [randomUUID(), randomUUID()];
let token = "";
let meetingId = "";
let published = "";
let draft = "";

type Handler = (req: NextRequest, ctx: { params: Promise<{ id: string }> }) => Promise<Response>;
const call = (handler: unknown, query = "", lessonId = "") =>
  (handler as Handler)(new NextRequest(`${process.env.APP_URL}/api${query}`), { params: Promise.resolve({ id: lessonId }) });

beforeAll(async () => {
  for (const u of [id, otherId]) await db.user.create({ data: { id: u, email: `${u}@test.local`, name: "App", passwordHash: "fixture", roles: ["MEMBER"] } });
  token = (await createSession(id)).token;
  // Data distante para não colidir com outros testes; o encontro é único por dia.
  meetingId = (await db.ebdMeeting.create({ data: { date: new Date("2031-05-04T00:00:00Z"), title: "Encontro" } })).id;
  const data = { meetingId, title: "Aula", reviewNote: "recado interno", keyVerses: ["Romanos 8.28", "sem referência"] };
  published = (await db.ebdLesson.create({ data: { ...data, slot: "MORNING", status: "PUBLISHED", publishedAt: new Date() } })).id;
  draft = (await db.ebdLesson.create({ data: { ...data, slot: "EVENING", status: "DRAFT" } })).id;
  await db.ebdLessonNote.createMany({ data: [{ lessonId: published, userId: id, body: "minha" }, { lessonId: published, userId: otherId, body: "de outra pessoa" }] });
});
beforeEach(() => {
  request.headers = new Headers({ host: new URL(process.env.APP_URL!).host, authorization: `Bearer ${token}` });
});
afterAll(async () => {
  await db.ebdMeeting.deleteMany({ where: { id: meetingId } });
  await db.user.deleteMany({ where: { id: { in: [id, otherId] } } });
});

it("exige sessão em todas as leituras do app", async () => {
  request.headers.delete("authorization");
  for (const handler of [community, daily, dailyHistory, ebd, confirmed, lessons, lesson, notebook, medals, read, savedVideos]) {
    expect((await call(handler, "?bookId=1&chapter=1", published)).status).toBe(401);
  }
});

it("entrega a aula publicada sem dados internos nem notas de outra pessoa", async () => {
  const res = await call(lesson, "", published);
  expect(res.status).toBe(200);
  const text = await res.text();
  expect(text).not.toContain("recado interno");
  expect(text).not.toContain("de outra pessoa");
  expect(JSON.parse(text)).toMatchObject({ note: "minha", keyVerses: [{ ref: { bookId: 45, chapter: 8, verse: 28 } }, { ref: null }] });
  expect(await (await call(notebook)).json()).toMatchObject({ notes: [{ body: "minha" }] });
});

it("não abre aula em rascunho", async () => {
  expect((await call(lesson, "", draft)).status).toBe(404);
});

it("não antecipa o conteúdo de uma data futura", async () => {
  const { date } = await (await call(daily, "?date=2999-01-01")).json();
  expect(date).toBe((await (await call(daily)).json()).date);
});
