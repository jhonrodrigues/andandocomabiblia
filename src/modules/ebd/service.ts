import "server-only";
import { randomBytes } from "node:crypto";
import { z } from "zod";
import { Prisma, type EbdSlot, type Role } from "@prisma/client";
import { db } from "@/lib/db";
import { HttpError, forbidden, notFound } from "@/lib/http";
import { ebdCheckinStatus } from "./checkin-settings";
import { fromDateOnly, isDateOnly, toDateOnly } from "@/lib/dates";

export const SLOT_LABEL: Record<EbdSlot, string> = { MORNING: "9h às 9h50", EVENING: "17h às 17h50" };
export const SLOT_SHORT: Record<EbdSlot, string> = { MORNING: "9h", EVENING: "17h" };
export const DEFAULT_TTL_MIN = 15;

type Actor = { id: string; roles: Role[] };

/** Horários que o usuário pode operar: administrador todos; equipe EBD só os atribuídos. */
export async function operableSlots(actor: Actor): Promise<EbdSlot[]> {
  if (actor.roles.includes("ADMIN")) return ["MORNING", "EVENING"];
  if (!actor.roles.includes("EBD_TEAM")) return [];
  const rows = await db.ebdAssignment.findMany({ where: { userId: actor.id } });
  return rows.map((r) => r.slot);
}

/** Horários que o usuário pode consultar em relatórios. Coordenação e administração veem todos. */
export async function readableSlots(actor: Actor): Promise<EbdSlot[]> {
  if (actor.roles.includes("ADMIN") || actor.roles.includes("COORDINATOR")) return ["MORNING", "EVENING"];
  return operableSlots(actor);
}

export const openSessionSchema = z.object({
  date: z.string().refine(isDateOnly, "Data inválida"),
  title: z.string().trim().min(1).max(90),
  slot: z.enum(["MORNING", "EVENING"]),
  ttlMinutes: z.number().int().min(1).max(240).default(DEFAULT_TTL_MIN),
});

const newToken = () => randomBytes(24).toString("base64url");

/** Abre (ou renova) o QR de um horário. O token anterior do mesmo horário é revogado. */
export async function openSession(actor: Actor, input: z.infer<typeof openSessionSchema>) {
  const allowed = await operableSlots(actor);
  if (!allowed.includes(input.slot)) throw forbidden();
  return db.$transaction(async (tx) => {
    const date = fromDateOnly(input.date);
    const meeting = await tx.ebdMeeting.upsert({
      where: { date },
      create: { date, title: input.title },
      update: { title: input.title },
    });
    const now = new Date();
    const revoked = await tx.ebdSession.updateMany({
      where: { meetingId: meeting.id, slot: input.slot, revokedAt: null, expiresAt: { gt: now } },
      data: { revokedAt: now },
    });
    const session = await tx.ebdSession.create({
      data: {
        meetingId: meeting.id,
        slot: input.slot,
        token: newToken(),
        expiresAt: new Date(now.getTime() + input.ttlMinutes * 60_000),
        openedById: actor.id,
      },
    });
    await tx.auditLog.create({
      data: {
        actorId: actor.id,
        action: revoked.count ? "ebd.session.renew" : "ebd.session.open",
        entity: "EbdSession",
        entityId: session.id,
        meta: { date: input.date, slot: input.slot, ttlMinutes: input.ttlMinutes },
      },
    });
    return session;
  });
}

async function loadOperable(actor: Actor, sessionId: string) {
  const s = await db.ebdSession.findUnique({ where: { id: sessionId }, include: { meeting: true } });
  if (!s) throw notFound("Sessão");
  if (!(await operableSlots(actor)).includes(s.slot)) throw forbidden();
  return s;
}

export async function closeSession(actor: Actor, sessionId: string) {
  const s = await loadOperable(actor, sessionId);
  if (!s.revokedAt) {
    await db.$transaction([
      db.ebdSession.update({ where: { id: s.id }, data: { revokedAt: new Date() } }),
      db.auditLog.create({ data: { actorId: actor.id, action: "ebd.session.close", entity: "EbdSession", entityId: s.id } }),
    ]);
  }
}

export async function renewSession(actor: Actor, sessionId: string, ttlMinutes = DEFAULT_TTL_MIN) {
  const s = await loadOperable(actor, sessionId);
  return openSession(actor, { date: toDateOnly(s.meeting.date), title: s.meeting.title, slot: s.slot, ttlMinutes });
}

export type SessionState = "active" | "expired" | "closed";
export const sessionState = (s: { revokedAt: Date | null; expiresAt: Date }, now = new Date()): SessionState =>
  s.revokedAt ? "closed" : s.expiresAt <= now ? "expired" : "active";

export async function listMeetingsForAdmin(actor: Actor) {
  const slots = await readableSlots(actor);
  const sessions = await db.ebdSession.findMany({
    where: { slot: { in: slots } },
    orderBy: { createdAt: "desc" },
    take: 40,
    include: { meeting: true, _count: { select: { attendances: true } } },
  });
  return sessions.map((s) => ({
    id: s.id,
    title: s.meeting.title,
    date: toDateOnly(s.meeting.date),
    slot: s.slot,
    state: sessionState(s),
    expiresAt: s.expiresAt.toISOString(),
    attendances: s._count.attendances,
  }));
}

export async function getSessionForOperator(actor: Actor, sessionId: string) {
  const s = await loadOperable(actor, sessionId);
  const count = await db.ebdAttendance.count({ where: { sessionId: s.id } });
  const meetingCount = await db.ebdAttendance.count({ where: { meetingId: s.meetingId, session: { slot: s.slot } } });
  return {
    id: s.id,
    token: s.token,
    title: s.meeting.title,
    date: toDateOnly(s.meeting.date),
    slot: s.slot,
    state: sessionState(s),
    expiresAt: s.expiresAt.toISOString(),
    attendances: count,
    slotAttendances: meetingCount,
  };
}

// ───────── Membro ─────────

export type CheckinLookup =
  | { status: "unknown" }
  | { status: "ok" | "expired" | "closed"; session: { id: string; slot: EbdSlot; title: string; date: string; meetingId: string } };

export async function lookupToken(token: string): Promise<CheckinLookup> {
  if (!/^[A-Za-z0-9_-]{16,64}$/.test(token)) return { status: "unknown" };
  const s = await db.ebdSession.findUnique({ where: { token }, include: { meeting: true } });
  if (!s) return { status: "unknown" };
  const state = sessionState(s);
  return {
    status: state === "active" ? "ok" : state,
    session: { id: s.id, slot: s.slot, title: s.meeting.title, date: toDateOnly(s.meeting.date), meetingId: s.meetingId },
  };
}

export interface AttendanceDTO {
  id: string;
  meetingId: string;
  title: string;
  date: string;
  slot: EbdSlot;
  checkedInAt: string;
}

const toAttendance = (a: { id: string; meetingId: string; checkedInAt: Date; meeting: { title: string; date: Date }; session: { slot: EbdSlot } }): AttendanceDTO => ({
  id: a.id,
  meetingId: a.meetingId,
  title: a.meeting.title,
  date: toDateOnly(a.meeting.date),
  slot: a.session.slot,
  checkedInAt: a.checkedInAt.toISOString(),
});

/**
 * Confirma a presença do próprio membro. Idempotente: repetir devolve a mesma presença; presença já registrada
 * no encontro (inclusive por QR de outro horário) nunca cria um segundo registro.
 */
export async function confirmAttendance(userId: string, token: string): Promise<{ attendance: AttendanceDTO; alreadyRegistered: boolean }> {
  const found = await lookupToken(token);
  if (found.status === "unknown") throw new HttpError(404, "qr_unknown", "QR não reconhecido. Aponte a câmera para o QR atual exibido na aula.");
  const { session } = found;
  const include = { meeting: true, session: true } as const;

  const existing = await db.ebdAttendance.findUnique({ where: { userId_meetingId: { userId, meetingId: session.meetingId } }, include });
  if (existing) return { attendance: toAttendance(existing), alreadyRegistered: true };

  const availability = await ebdCheckinStatus();
  if (!availability.enabled) throw new HttpError(403, "ebd_checkin_unavailable", availability.message);

  if (found.status === "closed") throw new HttpError(410, "qr_closed", "Este QR foi encerrado ou renovado. Peça o QR atual à equipe.");
  if (found.status === "expired") throw new HttpError(410, "qr_expired", "Este QR expirou. Peça à equipe para exibir um novo.");

  try {
    const created = await db.ebdAttendance.create({ data: { userId, meetingId: session.meetingId, sessionId: session.id }, include });
    await db.auditLog.create({ data: { actorId: userId, action: "ebd.checkin", entity: "EbdAttendance", entityId: created.id, meta: { sessionId: session.id } } });
    return { attendance: toAttendance(created), alreadyRegistered: false };
  } catch (e) {
    if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === "P2002") {
      const again = await db.ebdAttendance.findUniqueOrThrow({ where: { userId_meetingId: { userId, meetingId: session.meetingId } }, include });
      return { attendance: toAttendance(again), alreadyRegistered: true };
    }
    throw e;
  }
}

export async function listMyAttendances(userId: string): Promise<AttendanceDTO[]> {
  const rows = await db.ebdAttendance.findMany({
    where: { userId },
    include: { meeting: true, session: true },
    orderBy: { meeting: { date: "desc" } },
  });
  return rows.map(toAttendance);
}

export async function countMyAttendances(userId: string) {
  return db.ebdAttendance.count({ where: { userId } });
}

/** Encontro mais próximo (hoje ou futuro) para exibir no cartão da EBD; senão o mais recente. */
export async function nextMeeting(today: string) {
  const upcoming = await db.ebdMeeting.findFirst({ where: { date: { gte: fromDateOnly(today) } }, orderBy: { date: "asc" } });
  const m = upcoming ?? (await db.ebdMeeting.findFirst({ orderBy: { date: "desc" } }));
  return m ? { id: m.id, title: m.title, date: toDateOnly(m.date) } : null;
}

// ───────── Relatórios ─────────

export const reportQuerySchema = z.object({
  from: z.string().refine(isDateOnly).optional(),
  to: z.string().refine(isDateOnly).optional(),
  slot: z.enum(["MORNING", "EVENING"]).optional(),
});

export async function attendanceReport(actor: Actor, q: z.infer<typeof reportQuerySchema>) {
  const slots = await readableSlots(actor);
  const slotFilter = q.slot ? slots.filter((s) => s === q.slot) : slots;
  const rows = await db.ebdAttendance.findMany({
    where: {
      session: { slot: { in: slotFilter } },
      meeting: { date: { ...(q.from ? { gte: fromDateOnly(q.from) } : {}), ...(q.to ? { lte: fromDateOnly(q.to) } : {}) } },
    },
    include: { meeting: true, session: true, user: { select: { id: true, name: true } } },
    orderBy: [{ meeting: { date: "desc" } }, { checkedInAt: "asc" }],
    take: 2000,
  });
  const byMeeting = new Map<string, { date: string; title: string; MORNING: number; EVENING: number; total: number }>();
  for (const r of rows) {
    const key = r.meetingId;
    const m = byMeeting.get(key) ?? { date: toDateOnly(r.meeting.date), title: r.meeting.title, MORNING: 0, EVENING: 0, total: 0 };
    m[r.session.slot]++;
    m.total++;
    byMeeting.set(key, m);
  }
  return {
    total: rows.length,
    bySlot: { MORNING: rows.filter((r) => r.session.slot === "MORNING").length, EVENING: rows.filter((r) => r.session.slot === "EVENING").length },
    meetings: [...byMeeting.values()],
    rows: rows.map((r) => ({ id: r.id, name: r.user.name, date: toDateOnly(r.meeting.date), slot: r.session.slot, checkedInAt: r.checkedInAt.toISOString() })),
  };
}
