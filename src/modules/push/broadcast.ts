import "server-only";
import { z } from "zod";
import { db } from "@/lib/db";
import { badRequest, notFound } from "@/lib/http";
import { deliver, pushConfigured, realSender, type Sender } from "@/modules/push/service";

export const broadcastSchema = z.object({
  title: z.string().trim().min(1).max(60),
  body: z.string().trim().min(1).max(180),
  // Só caminhos do próprio app (o service worker também recusa outros).
  url: z.string().max(200).regex(/^\/(?![/\\])/).default("/"),
  // "AAAA-MM-DDTHH:mm" no horário de Brasília; ausente envia agora.
  scheduledAt: z.string().regex(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/).optional(),
});

/** Aparelhos ativos de quem está com as notificações ligadas. */
const audience = { expiredAt: null, user: { isActive: true, pushPreference: { enabled: true } } };

export async function listBroadcasts() {
  const [devices, pending, history] = await Promise.all([
    db.pushSubscription.count({ where: audience }),
    db.pushBroadcast.findMany({ where: { sentAt: null }, orderBy: { scheduledAt: "asc" } }),
    db.pushBroadcast.findMany({ where: { sentAt: { not: null } }, orderBy: { sentAt: "desc" }, take: 20 }),
  ]);
  return { devices, pending, history, configured: pushConfigured() };
}

/**
 * Reserva e envia um aviso. Devolve null se outra execução já o reservou ou se foi cancelado.
 * shortcut: entrega no máximo uma vez; se o processo cair no meio, não reenvia. Usar fila se precisar de retomada.
 */
async function dispatch(id: string, now: Date, sender: Sender) {
  const claim = await db.pushBroadcast.updateMany({ where: { id, sentAt: null }, data: { sentAt: now } });
  if (!claim.count) return null;
  const { title, body, url } = await db.pushBroadcast.findUniqueOrThrow({ where: { id } });
  const subs = await db.pushSubscription.findMany({ where: audience });
  const r = await deliver(subs, JSON.stringify({ title, body, url }), sender);
  return db.pushBroadcast.update({ where: { id }, data: { sent: r.ok, failed: r.failed + r.expired } });
}

export async function createBroadcast(actorId: string, input: z.infer<typeof broadcastSchema>, now = new Date(), sender: Sender = realSender) {
  if (sender === realSender && !pushConfigured()) throw badRequest("As chaves de notificação não estão configuradas no servidor.", "push_not_configured");
  const { scheduledAt, ...message } = input;
  const at = scheduledAt ? new Date(`${scheduledAt}:00-03:00`) : now;
  if (Number.isNaN(at.getTime()) || (scheduledAt && at <= now)) throw badRequest("Escolha uma data e hora no futuro.", "invalid_schedule");
  const row = await db.pushBroadcast.create({ data: { ...message, scheduledAt: at } });
  await db.auditLog.create({ data: { actorId, action: scheduledAt ? "push.schedule" : "push.send", entity: "PushBroadcast", entityId: row.id, meta: input } });
  if (scheduledAt) return row;
  return (await dispatch(row.id, now, sender)) ?? row;
}

export async function cancelBroadcast(actorId: string, id: string) {
  const { count } = await db.pushBroadcast.deleteMany({ where: { id, sentAt: null } });
  if (!count) throw notFound("Aviso agendado");
  await db.auditLog.create({ data: { actorId, action: "push.cancel", entity: "PushBroadcast", entityId: id } });
}

/** Envia os avisos agendados que já venceram. Chamado a cada minuto junto com o lembrete diário. */
export async function sendDueBroadcasts(now = new Date(), sender: Sender = realSender) {
  if (sender === realSender && !pushConfigured()) return 0;
  const due = await db.pushBroadcast.findMany({ where: { sentAt: null, scheduledAt: { lte: now } }, select: { id: true } });
  let count = 0;
  for (const { id } of due) if (await dispatch(id, now, sender)) count++;
  return count;
}
