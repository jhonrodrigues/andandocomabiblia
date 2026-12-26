import "server-only";
import * as webpush from "web-push";
import { z } from "zod";
import { db } from "@/lib/db";
import { env } from "@/lib/env";
import { badRequest } from "@/lib/http";
import { campaignToday } from "@/lib/campaign";
import { CAMPAIGN_TZ, fromDateOnly } from "@/lib/dates";
import { getCurrentPublishedPlan, resolveReadingDay } from "@/modules/plans/service";
import { formatDayTitle } from "@/modules/plans/format";
import { chapterKey } from "@/modules/reading/progress-calc";
import { toDateOnly } from "@/lib/dates";

export const preferenceSchema = z.object({
  enabled: z.boolean(),
  time: z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, "Horário inválido"),
});

const webSubscription = z.object({
  endpoint: z.string().url().max(1000).refine((u) => u.startsWith("https://"), "O endpoint precisa ser https"),
  keys: z.object({ p256dh: z.string().min(10).max(200), auth: z.string().min(6).max(100) }),
});
// O app manda só o token do Expo; as chaves são exclusivas do Web Push e ficam vazias.
const appSubscription = z.object({ endpoint: z.string().max(200).regex(/^ExponentPushToken\[[^\]\s]+\]$/) })
  .transform(({ endpoint }) => ({ endpoint, keys: { p256dh: "", auth: "" } }));

export const subscribeSchema = z.union([webSubscription, appSubscription]);

export function pushConfigured() {
  const e = env();
  return !!(e.VAPID_PUBLIC_KEY && e.VAPID_PRIVATE_KEY && e.VAPID_SUBJECT);
}

export const publicKey = () => env().VAPID_PUBLIC_KEY ?? null;

export async function getPreference(userId: string) {
  const [pref, subs] = await Promise.all([
    db.pushPreference.findUnique({ where: { userId } }),
    db.pushSubscription.count({ where: { userId, expiredAt: null } }),
  ]);
  return { enabled: pref?.enabled ?? false, time: pref?.time ?? "07:00", devices: subs, configured: pushConfigured() };
}

export async function savePreference(userId: string, input: z.infer<typeof preferenceSchema>) {
  await db.pushPreference.upsert({ where: { userId }, create: { userId, ...input }, update: input });
}

export async function saveSubscription(userId: string, input: z.infer<typeof subscribeSchema>, userAgent?: string | null) {
  await db.pushSubscription.upsert({
    where: { endpoint: input.endpoint },
    // O endpoint pertence a um navegador/dispositivo; se trocar de conta, passa para a conta atual.
    create: { userId, endpoint: input.endpoint, p256dh: input.keys.p256dh, auth: input.keys.auth, userAgent: userAgent?.slice(0, 200) ?? null },
    update: { userId, p256dh: input.keys.p256dh, auth: input.keys.auth, expiredAt: null },
  });
}

export async function removeSubscription(userId: string, endpoint: string) {
  await db.pushSubscription.deleteMany({ where: { userId, endpoint } });
}

const nowInSp = (now: Date) => {
  const parts = new Intl.DateTimeFormat("en-GB", { timeZone: CAMPAIGN_TZ, hour: "2-digit", minute: "2-digit", hour12: false }).formatToParts(now);
  const h = Number(parts.find((p) => p.type === "hour")!.value) % 24;
  const m = Number(parts.find((p) => p.type === "minute")!.value);
  return h * 60 + m;
};
const minutes = (hhmm: string) => Number(hhmm.slice(0, 2)) * 60 + Number(hhmm.slice(3));

export type Sender = (sub: { endpoint: string; keys: { p256dh: string; auth: string } }, payload: string) => Promise<void>;

// shortcut: um pedido por aparelho e sem ler recibos; usar lotes de 100 e recibos se passar de alguns milhares de aparelhos.
async function sendToApp(to: string, payload: string) {
  const { title, body, url } = JSON.parse(payload) as { title: string; body: string; url: string };
  const res = await fetch("https://exp.host/--/api/v2/push/send", {
    method: "POST",
    headers: { "Content-Type": "application/json", Accept: "application/json" },
    // O canal "avisos" é criado pelo app antes de registrar o token; sem ele o Android não mostra nada.
    body: JSON.stringify({ to, title, body, data: { url }, sound: "default", channelId: "avisos", priority: "high", ttl: 6 * 3600 }),
    signal: AbortSignal.timeout(10_000),
  });
  const ticket = (await res.json().catch(() => null))?.data;
  if (res.ok && ticket?.status === "ok") return;
  const code = ticket?.details?.error;
  throw Object.assign(new Error(`Expo Push: ${code ?? res.status}`), { statusCode: code === "DeviceNotRegistered" ? 410 : undefined });
}

export const realSender: Sender = async (sub, payload) => {
  if (!sub.endpoint.startsWith("https://")) return sendToApp(sub.endpoint, payload);
  const e = env();
  webpush.setVapidDetails(e.VAPID_SUBJECT!, e.VAPID_PUBLIC_KEY!, e.VAPID_PRIVATE_KEY!);
  await webpush.sendNotification(sub, payload, { TTL: 6 * 3600 });
};

const BATCH = 20;

/** Envia o mesmo payload a vários aparelhos, em lotes, e marca as inscrições expiradas (404/410). */
export async function deliver(subs: { id: string; endpoint: string; p256dh: string; auth: string }[], payload: string, sender: Sender) {
  const result = { ok: 0, expired: 0, failed: 0 };
  for (let i = 0; i < subs.length; i += BATCH) {
    await Promise.all(subs.slice(i, i + BATCH).map(async (s) => {
      try {
        await sender({ endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } }, payload);
        result.ok++;
      } catch (e) {
        const status = (e as { statusCode?: number }).statusCode;
        if (status === 404 || status === 410) {
          await db.pushSubscription.update({ where: { id: s.id }, data: { expiredAt: new Date() } });
          result.expired++;
        } else result.failed++;
      }
    }));
  }
  return result;
}

const WINDOW_MIN = 180; // só envia até 3h depois do horário escolhido (evita lembrete "atrasado" após falha)

/**
 * Envia os lembretes devidos agora. Uma entrega por pessoa e dia (PushDelivery único), respeita a preferência
 * e o horário de cada pessoa em America/Sao_Paulo, pula quem já concluiu a leitura do dia e marca inscrições
 * expiradas (404/410) para não insistir.
 */
export async function sendDueReminders(now = new Date(), sender: Sender = realSender) {
  const result = { checked: 0, sent: 0, skipped: 0, expired: 0, failed: 0 };
  if (sender === realSender && !pushConfigured()) return { ...result, error: "VAPID não configurado" };
  const today = campaignToday();
  const plan = await getCurrentPublishedPlan();
  const reading = plan ? resolveReadingDay(plan.days, today) : null;
  if (!reading?.isToday) return { ...result, skipped: 0, note: "Sem leitura publicada para hoje" };

  const nowMin = nowInSp(now);
  const prefs = await db.pushPreference.findMany({ where: { enabled: true }, include: { user: { select: { isActive: true } } } });
  const date = fromDateOnly(today);
  const title = formatDayTitle(reading.day.chapters);

  for (const pref of prefs) {
    result.checked++;
    const target = minutes(pref.time);
    if (!pref.user.isActive || nowMin < target || nowMin - target > WINDOW_MIN) { result.skipped++; continue; }
    // Só navegadores: o app agenda o próprio lembrete no aparelho.
    const subs = await db.pushSubscription.findMany({ where: { userId: pref.userId, expiredAt: null, endpoint: { startsWith: "https://" } } });
    if (!subs.length) { result.skipped++; continue; }
    // Já concluiu a leitura de hoje: não incomoda.
    const done = await db.readingProgress.findMany({ where: { userId: pref.userId, planId: plan!.id, date } });
    const keys = new Set(done.map((r) => chapterKey(toDateOnly(r.date), r.bookId, r.chapter)));
    if (reading.day.chapters.every((c) => keys.has(chapterKey(today, c.bookId, c.chapter)))) { result.skipped++; continue; }

    // Reserva a entrega do dia; se outra execução já reservou, pula.
    const claim = await db.pushDelivery.createMany({ data: [{ userId: pref.userId, date }], skipDuplicates: true });
    if (claim.count === 0) { result.skipped++; continue; }

    const payload = JSON.stringify({ title: "Hora da leitura", body: `Hoje: ${title}`, url: `/leitura/${today}` });
    const delivery = await deliver(subs, payload, sender);
    result.expired += delivery.expired;
    result.failed += delivery.failed;
    if (delivery.ok > 0) result.sent++;
    else await db.pushDelivery.deleteMany({ where: { userId: pref.userId, date } }); // nada chegou: tenta de novo na próxima execução
  }
  return result;
}

export function assertCronAuthorized(header: string | null) {
  const secret = env().CRON_SECRET;
  if (!secret || header !== `Bearer ${secret}`) throw badRequest("Não autorizado.", "cron_unauthorized");
}
