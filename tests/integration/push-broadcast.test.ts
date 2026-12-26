import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { db } from "@/lib/db";
import { broadcastSchema, cancelBroadcast, createBroadcast, searchRecipients, sendDueBroadcasts } from "@/modules/push/broadcast";
import { deliver, realSender, removeSubscription, saveSubscription, subscribeSchema, type Sender } from "@/modules/push/service";

const TAG = `itest-push-${Date.now()}`;
const got: string[] = [];
const sender: Sender = async (sub) => {
  if (!sub.endpoint.includes(TAG)) return;
  if (sub.endpoint.endsWith("gone")) throw Object.assign(new Error("gone"), { statusCode: 410 });
  got.push(sub.endpoint.split("/").pop()!);
};
let actor = "";

async function member(name: string, enabled: boolean) {
  const u = await db.user.create({ data: { email: `${TAG}-${name}@test.local`, name: TAG, passwordHash: "x", pushPreference: { create: { enabled } } } });
  await db.pushSubscription.create({ data: { userId: u.id, endpoint: `https://push.test/${TAG}/${name}`, p256dh: "k".repeat(20), auth: "a".repeat(10) } });
  return u.id;
}

beforeAll(async () => {
  actor = await member("on", true);
  await member("off", false);
  await member("gone", true);
});

afterAll(async () => {
  await db.pushBroadcast.deleteMany({ where: { title: TAG } });
  await db.auditLog.deleteMany({ where: { actorId: actor } });
  await db.user.deleteMany({ where: { email: { startsWith: TAG } } });
  await db.$disconnect();
});

describe("avisos do painel", () => {
  const msg = { title: TAG, body: "Novidade", url: "/" };

  it("envia só a quem está com notificações ligadas e expira inscrição morta", async () => {
    await createBroadcast(actor, msg, new Date(), sender);
    expect(got).toEqual(["on"]);
    const dead = await db.pushSubscription.findFirstOrThrow({ where: { endpoint: { endsWith: `${TAG}/gone` } } });
    expect(dead.expiredAt).not.toBeNull();
  });

  it("agendado sai uma única vez, no horário de Brasília", async () => {
    got.length = 0;
    const now = new Date("2026-01-10T12:00:00Z");
    await createBroadcast(actor, { ...msg, scheduledAt: "2026-01-10T10:00" }, now, sender); // 13:00 UTC
    await sendDueBroadcasts(new Date("2026-01-10T12:59:00Z"), sender);
    expect(got).toEqual([]);
    await sendDueBroadcasts(new Date("2026-01-10T13:00:00Z"), sender);
    await sendDueBroadcasts(new Date("2026-01-10T13:01:00Z"), sender);
    expect(got).toEqual(["on"]);
  });

  it("cancela agendado, recusa horário passado e link externo", async () => {
    got.length = 0;
    const row = await createBroadcast(actor, { ...msg, scheduledAt: "2099-01-01T10:00" }, new Date(), sender);
    await cancelBroadcast(actor, row.id);
    await sendDueBroadcasts(new Date("2099-01-02T00:00:00Z"), sender);
    expect(got).toEqual([]);
    await expect(createBroadcast(actor, { ...msg, scheduledAt: "2020-01-01T10:00" }, new Date(), sender)).rejects.toThrow();
    expect(broadcastSchema.safeParse({ ...msg, url: "//evil.com" }).success).toBe(false);
  });
});

describe("filtros de público", () => {
  const msg = { title: TAG, body: "Novidade", url: "/" };
  const ids: Record<string, string> = {};
  const agents = { chrome: "Mozilla/5.0 (Linux; Android 15) Chrome/140", nativoAndroid: "okhttp/4.12.0", safari: "Mozilla/5.0 (iPhone; CPU iPhone OS 18_0)", nativoIos: "AndandocomaBblia/1 CFNetwork/3826 Darwin/24.0.0", mac: "Mozilla/5.0 (Macintosh)" };

  beforeAll(async () => {
    for (const [name, userAgent] of Object.entries(agents)) {
      ids[name] = await member(name, true);
      await db.pushSubscription.updateMany({ where: { userId: ids[name] }, data: { userAgent } });
    }
  });

  const sent = async (filter: object) => {
    got.length = 0;
    await createBroadcast(actor, { ...msg, ...filter }, new Date(), sender);
    return got.toSorted();
  };

  it("separa Android e iPhone, no navegador e no app", async () => {
    expect(await sent({ platform: "ANDROID" })).toEqual(["chrome", "nativoAndroid"]);
    expect(await sent({ platform: "IOS" })).toEqual(["nativoIos", "safari"]);
  });

  it("envia só às pessoas escolhidas e combina com o aparelho", async () => {
    expect(await sent({ userIds: [ids.mac, ids.chrome] })).toEqual(["chrome", "mac"]);
    expect(await sent({ userIds: [ids.mac, ids.chrome], platform: "ANDROID" })).toEqual(["chrome"]);
  });

  it("agendado mantém o público escolhido", async () => {
    got.length = 0;
    const now = new Date("2026-01-10T12:00:00Z");
    await createBroadcast(actor, { ...msg, userIds: [ids.safari], scheduledAt: "2026-01-10T10:00" }, now, sender);
    await sendDueBroadcasts(new Date("2026-01-10T13:00:00Z"), sender);
    expect(got).toEqual(["safari"]);
  });

  it("recusa lista vazia para não enviar a todos", () => {
    expect(broadcastSchema.safeParse({ ...msg, userIds: [] }).success).toBe(false);
  });

  it("busca só quem pode receber, com e-mail mascarado", async () => {
    const people = await searchRecipients(TAG);
    expect(people.map((p) => p.id)).toContain(ids.chrome);
    expect(people.every((p) => p.email === "it***@test.local")).toBe(true);
    expect(people.find((p) => p.id === ids.chrome)!.devices).toEqual({ all: 1, ANDROID: 1, IOS: 0 });
    const off = await db.user.findUniqueOrThrow({ where: { email: `${TAG}-off@test.local` } });
    expect(people.map((p) => p.id)).not.toContain(off.id);
  });
});

describe("push do app", () => {
  const endpoint = `ExponentPushToken[${TAG}]`;
  const row = () => db.pushSubscription.findUnique({ where: { endpoint } });
  const payload = JSON.stringify({ title: "T", body: "B", url: "/ebd" });

  it("aceita só token do Expo ou inscrição completa do navegador", () => {
    expect(subscribeSchema.safeParse({ endpoint }).success).toBe(true);
    expect(subscribeSchema.safeParse({ endpoint: "https://push.test/sem-chaves" }).success).toBe(false);
    expect(subscribeSchema.safeParse({ endpoint: "http://interno" }).success).toBe(false);
  });

  it("envia pelo Expo, mantém em falha temporária, expira token morto e remove", async () => {
    await saveSubscription(actor, subscribeSchema.parse({ endpoint }));
    const reply = vi.fn();
    vi.stubGlobal("fetch", reply);
    try {
      reply.mockResolvedValueOnce(Response.json({ data: { status: "ok", id: "1" } }));
      expect(await deliver([(await row())!], payload, realSender)).toEqual({ ok: 1, expired: 0, failed: 0 });
      expect(JSON.parse(reply.mock.calls[0][1].body)).toMatchObject({ to: endpoint, title: "T", body: "B", data: { url: "/ebd" }, channelId: "avisos" });

      reply.mockResolvedValueOnce(Response.json({ errors: [{ code: "TOO_MANY_REQUESTS" }] }, { status: 429 }));
      expect(await deliver([(await row())!], payload, realSender)).toEqual({ ok: 0, expired: 0, failed: 1 });
      expect((await row())!.expiredAt).toBeNull();

      reply.mockResolvedValueOnce(Response.json({ data: { status: "error", details: { error: "DeviceNotRegistered" } } }));
      expect(await deliver([(await row())!], payload, realSender)).toEqual({ ok: 0, expired: 1, failed: 0 });
      expect((await row())!.expiredAt).not.toBeNull();
    } finally {
      vi.unstubAllGlobals();
    }
    await removeSubscription(actor, endpoint);
    expect(await row()).toBeNull();
  });
});
