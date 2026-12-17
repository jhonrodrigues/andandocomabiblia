import "server-only";
import { z } from "zod";
import { Prisma, type ContentKind, type PastorDayStatus, type Role } from "@prisma/client";
import { db } from "@/lib/db";
import { HttpError, badRequest, forbidden, notFound } from "@/lib/http";
import { fromDateOnly, longDate, toDateOnly, todayInCampaignTz } from "@/lib/dates";
import { campaignToday } from "@/lib/campaign";
import { can } from "@/modules/accounts/permissions";
import { notifyUsers } from "@/modules/ebd/lessons";
import { assertDayComplete, publishDrafts, saveContent, type saveContentSchema } from "./service";

type Actor = { id: string; roles: Role[] };

export const assignSchema = z.object({ pastorId: z.string().uuid().nullable() });
export const dayActionSchema = z.discriminatedUnion("action", [
  z.object({ action: z.literal("submit") }),
  z.object({ action: z.literal("withdraw") }),
  // submittedAt identifica o envio que a equipe leu: um reenvio posterior precisa de nova leitura.
  z.object({ action: z.literal("approve"), submittedAt: z.string().datetime() }),
  z.object({ action: z.literal("return"), note: z.string().trim().min(1).max(500) }),
]);

const conflict = (code: string, message: string) => new HttpError(409, code, message);
const changed = () => conflict("day_status", "Este dia mudou de situação. Atualize a página.");

const audit = (tx: Prisma.TransactionClient, actorId: string, action: string, date: string, meta?: Prisma.InputJsonValue) =>
  tx.auditLog.create({ data: { actorId, action: `content.day.${action}`, entity: "PastorDay", entityId: date, meta } });

// ───────── Escala ─────────

export async function assignPastor(actor: Actor, date: string, pastorId: string | null) {
  if (!can(actor.roles, "plan:manage")) throw forbidden();
  if (date < todayInCampaignTz()) throw conflict("day_past", "Esta data já passou; a escala não pode mais mudar.");
  if (pastorId) {
    const p = await db.user.findUnique({ where: { id: pastorId }, select: { isActive: true, roles: true } });
    if (!p?.isActive || !p.roles.includes("PASTOR")) throw badRequest("Escolha um pastor ativo.", "invalid_pastor");
  }
  const locked = () => conflict("day_locked", "O conteúdo já foi enviado ou aprovado. Devolva para ajustes antes de mudar o pastor.");
  const where = { date: fromDateOnly(date), status: "DRAFT" as const };
  try {
    await db.$transaction(async (tx) => {
      if (!pastorId) {
        if (!(await tx.pastorDay.deleteMany({ where })).count) throw locked();
      } else {
        const { count } = await tx.pastorDay.updateMany({ where, data: { pastorId, reviewNote: null, submittedAt: null } });
        if (!count) await tx.pastorDay.create({ data: { date: where.date, pastorId } });
      }
      await audit(tx, actor.id, "assign", date, { pastorId });
    });
  } catch (e) {
    if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === "P2002") throw locked();
    throw e;
  }
}

export const listPastors = () =>
  db.user.findMany({ where: { isActive: true, roles: { has: "PASTOR" } }, select: { id: true, name: true }, orderBy: { name: "asc" } });

// ───────── Conteúdo do pastor ─────────

/** Trava o dia do pastor em rascunho até o fim da transação, para o envio não ocorrer no meio de uma edição. */
async function lockOwnDraft(tx: Prisma.TransactionClient, actor: Actor, date: string) {
  if (!can(actor.roles, "content:write")) throw forbidden();
  const own = { date: fromDateOnly(date), pastorId: actor.id };
  const { count } = await tx.pastorDay.updateMany({ where: { ...own, status: "DRAFT" }, data: { updatedAt: new Date() } });
  if (count) return;
  if (!(await tx.pastorDay.count({ where: own }))) throw notFound("Dia");
  throw conflict("day_locked", "O conteúdo já foi enviado. Retire da aprovação para editar.");
}

/** Item agendado diretamente pela equipe não é alterado pelo pastor: salvar cancelaria o agendamento. */
async function assertNotScheduled(tx: Prisma.TransactionClient, date: string, kind: ContentKind) {
  if (await tx.dailyContent.count({ where: { date: fromDateOnly(date), kind, scheduledAt: { not: null } } })) {
    throw conflict("team_scheduled", "A equipe já agendou este item. Fale com a equipe de conteúdo para alterá-lo.");
  }
}

export async function savePastorContent(actor: Actor, input: Omit<z.infer<typeof saveContentSchema>, "intent" | "scheduledAt">) {
  await db.$transaction(async (tx) => {
    await lockOwnDraft(tx, actor, input.date);
    await assertNotScheduled(tx, input.date, input.kind);
    await saveContent(actor.id, { ...input, intent: "draft" }, actor.id, tx);
  });
}

/** Vídeos são ligados à data: a equipe acessa todos; o pastor, só os dos próprios dias. */
export async function assertVideoAccess(actor: Actor, date: string, { write = false } = {}) {
  if (can(actor.roles, "plan:manage")) return;
  const own = can(actor.roles, "content:write") &&
    (await db.pastorDay.count({ where: { date: fromDateOnly(date), pastorId: actor.id, ...(write ? { status: "DRAFT" } : {}) } }));
  if (!own) throw forbidden();
}

// ───────── Ciclo de vida ─────────

/** Desfaz a aprovação do que o membro ainda não viu: volta a ser rascunho. De hoje para trás, continua no ar. */
async function withdrawDay(tx: Prisma.TransactionClient, date: string) {
  await tx.dailyContent.updateMany({ where: { date: fromDateOnly(date), draftAuthorId: { not: null } }, data: { scheduledAt: null } });
  if (date <= campaignToday()) return;
  const rows = await tx.dailyContent.findMany({ where: { date: fromDateOnly(date), publishedTitle: { not: null } } });
  for (const c of rows) {
    await tx.dailyContent.update({
      where: { id: c.id },
      data: {
        ...(c.draftTitle ? {} : { draftTitle: c.publishedTitle, draftBody: c.publishedBody, draftEdition: c.publishedEdition, draftImage: c.publishedImage, draftAuthorId: c.publishedAuthorId }),
        publishedTitle: null, publishedBody: null, publishedEdition: null, publishedImage: null, publishedAuthorId: null, publishedAt: null,
      },
    });
  }
}

export async function changeDay(actor: Actor, date: string, input: z.infer<typeof dayActionSchema>) {
  const byPastor = input.action === "submit" || input.action === "withdraw";
  if (!can(actor.roles, byPastor ? "content:write" : "plan:manage")) throw forbidden();
  const day = await db.pastorDay.findUnique({ where: { date: fromDateOnly(date) } });
  if (!day || (byPastor && day.pastorId !== actor.id)) throw notFound("Dia");

  await db.$transaction(async (tx) => {
    // A mudança só vale se o dia ainda estiver como foi lido.
    const move = async (from: PastorDayStatus[], data: Prisma.PastorDayUncheckedUpdateManyInput, extra: Prisma.PastorDayWhereInput = {}) => {
      const { count } = await tx.pastorDay.updateMany({ where: { date: day.date, pastorId: day.pastorId, status: { in: from }, ...extra }, data });
      if (!count) throw changed();
    };
    if (input.action === "submit") {
      await move(["DRAFT"], { status: "IN_REVIEW", submittedAt: new Date(), reviewNote: null });
      await assertDayComplete(tx, date);
    } else if (input.action === "withdraw") {
      await move(["IN_REVIEW"], { status: "DRAFT" });
    } else if (input.action === "approve") {
      await move(["IN_REVIEW"], { status: "APPROVED" }, { submittedAt: new Date(input.submittedAt) });
      await assertDayComplete(tx, date);
      // Publicar já: o membro só vê o conteúdo quando a data chega. Itens que a equipe agendou seguem o agendamento.
      await publishDrafts({ date: day.date, scheduledAt: null }, new Date(), tx);
    } else {
      await move(["IN_REVIEW", "APPROVED"], { status: "DRAFT", reviewNote: input.note });
      if (day.status === "APPROVED") await withdrawDay(tx, date);
    }
    await audit(tx, actor.id, input.action, date, input.action === "return" ? { note: input.note } : undefined);
  });

  const label = longDate(date);
  if (input.action === "submit") {
    const team = await db.user.findMany({ where: { isActive: true, roles: { has: "CONTENT" } }, select: { id: true } });
    await notifyUsers(team.map((u) => u.id), { title: "Devocional para aprovar", body: `${label} · aprove no portal, em Conteúdo diário.`, url: "/" });
  } else if (input.action === "approve") {
    await notifyUsers([day.pastorId], { title: "Conteúdo aprovado", body: `Seu conteúdo de ${label} foi aprovado.`, url: "/" });
  } else if (input.action === "return") {
    await notifyUsers([day.pastorId], { title: `Ajustes pedidos · ${label}`, body: input.note.slice(0, 140), url: "/" });
  }
}

// ───────── Leitura ─────────

export interface PastorDayView {
  date: string;
  pastorId: string;
  pastor: string;
  status: PastorDayStatus;
  reviewNote: string | null;
  submittedAt: string | null;
}

const include = { pastor: { select: { name: true } } } as const;
const toView = (d: Prisma.PastorDayGetPayload<{ include: typeof include }>): PastorDayView => ({
  date: toDateOnly(d.date), pastorId: d.pastorId, pastor: d.pastor.name, status: d.status, reviewNote: d.reviewNote, submittedAt: d.submittedAt?.toISOString() ?? null,
});

export async function getPastorDay(date: string) {
  const day = await db.pastorDay.findUnique({ where: { date: fromDateOnly(date) }, include });
  return day ? toView(day) : null;
}

export async function listReviewQueue() {
  return (await db.pastorDay.findMany({ where: { status: "IN_REVIEW" }, include, orderBy: { date: "asc" } })).map(toView);
}

/** Próximos dias em ordem; depois os 30 mais recentes já passados. */
export async function listMyDays(actor: Actor) {
  const today = fromDateOnly(todayInCampaignTz());
  const [next, past] = await Promise.all([
    db.pastorDay.findMany({ where: { pastorId: actor.id, date: { gte: today } }, include, orderBy: { date: "asc" } }),
    db.pastorDay.findMany({ where: { pastorId: actor.id, date: { lt: today } }, include, orderBy: { date: "desc" }, take: 30 }),
  ]);
  const content = await db.dailyContent.findMany({
    where: { date: { in: [...next, ...past].map((d) => d.date) }, OR: [{ draftTitle: { not: null } }, { publishedTitle: { not: null } }] },
    select: { date: true, kind: true },
  });
  const row = (d: (typeof next)[number]) => ({ ...toView(d), kinds: content.filter((c) => +c.date === +d.date).map((c) => c.kind) });
  return { next: next.map(row), past: past.map(row) };
}
