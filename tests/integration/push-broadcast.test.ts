import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { db } from "@/lib/db";
import { broadcastSchema, cancelBroadcast, createBroadcast, sendDueBroadcasts } from "@/modules/push/broadcast";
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
