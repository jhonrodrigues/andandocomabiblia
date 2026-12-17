import { randomUUID } from "node:crypto";
import { afterAll, beforeAll, beforeEach, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";

const request = vi.hoisted(() => ({ headers: new Headers(), cookies: new Map<string, string>() }));
vi.mock("next/headers", () => ({
  headers: async () => request.headers,
  cookies: async () => ({
    get: (name: string) => (request.cookies.has(name) ? { value: request.cookies.get(name) } : undefined),
    set: (name: string, value: string) => void request.cookies.set(name, value),
  }),
}));
vi.mock("@/integrations/inpeace", async (original) => ({ ...(await original<object>()), loginInpeace: vi.fn(async () => ({})) }));
vi.mock("@/modules/accounts/inpeace", async (original) => ({ ...(await original<object>()), provisionInpeaceUser: vi.fn(async () => ({ id, name: "App", roles: ["ADMIN"] })) }));

import { db } from "@/lib/db";
import { POST as login } from "@/app/api/auth/inpeace/route";
import { POST as logout } from "@/app/api/auth/logout/route";
import { GET as plan } from "@/app/api/plan/route";
import { getSessionUser } from "@/modules/accounts/session";

const id = randomUUID();
const appHost = () => new URL(process.env.APP_URL!).host;
const signIn = (extra: Record<string, string> = {}) =>
  login(new NextRequest(`${process.env.APP_URL}/api/auth/inpeace`, { method: "POST", headers: { "x-real-ip": "203.0.113.9", ...extra }, body: JSON.stringify({ email: `${id}@test.local`, password: "x" }) }), {});
const call = (handler: typeof plan, method = "GET") => handler(new NextRequest(`${process.env.APP_URL}/api`, { method }), {});

beforeAll(async () => {
  vi.stubEnv("LAGOINHA_API_KEY", "test");
  vi.stubEnv("INPEACE_TRUST_REAL_IP", "true");
  await db.user.create({ data: { id, email: `${id}@test.local`, name: "App", passwordHash: "fixture", roles: ["ADMIN"] } });
});
beforeEach(() => {
  request.headers = new Headers({ host: appHost() });
  request.cookies.clear();
});
afterAll(async () => {
  vi.unstubAllEnvs();
  await db.user.deleteMany({ where: { id } });
});

it("entrega token só ao app e encerra a sessão Bearer no logout", async () => {
  const { token } = await (await signIn({ "x-acb-client": "app" })).json();
  expect(token).toBeTruthy();
  expect(request.cookies.size).toBe(0);
  expect((await call(plan)).status).toBe(401);

  request.headers.set("authorization", `Bearer ${token}`);
  const res = await call(plan);
  expect(res.status).toBe(200);
  expect(await res.json()).toMatchObject({ user: { name: "App" }, days: expect.any(Array) });
  expect(await getSessionUser("ADMIN")).toBeNull();

  expect((await call(logout, "POST")).status).toBe(200);
  expect((await call(plan)).status).toBe(401);
});

it("mantém o site em cookie, sem expor o token", async () => {
  expect(await (await signIn()).json()).not.toHaveProperty("token");
  expect(request.cookies.get("acb_session")).toBeTruthy();
  expect((await call(plan)).status).toBe(200);
});
