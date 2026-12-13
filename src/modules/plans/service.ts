import "server-only";
import { z } from "zod";
import { Prisma, type RevisionStatus } from "@prisma/client";
import { db } from "@/lib/db";
import { badRequest, notFound } from "@/lib/http";
import { addDays, diffDays, fromDateOnly, isDateOnly, toDateOnly } from "@/lib/dates";
import { formatChapterRef, parseChapterLine, type ChapterRef } from "@/modules/bible/canon";
import { CALENDARIO_2027 } from "./data/calendario-2027";
import { parseFolheto } from "./folheto";
import { parseCalendar, type ImportReport } from "./import";

export interface PlanDayView {
  date: string;
  chapters: (ChapterRef & { reference: string; position: number })[];
}

const refWithLabel = (c: { bookId: number; chapter: number; position: number }) => ({
  bookId: c.bookId,
  chapter: c.chapter,
  position: c.position,
  reference: formatChapterRef(c.bookId, c.chapter),
});

function groupDays(rows: { date: Date; position: number; bookId: number; chapter: number }[]): PlanDayView[] {
  const map = new Map<string, PlanDayView>();
  for (const r of [...rows].sort((a, b) => +a.date - +b.date || a.position - b.position)) {
    const date = toDateOnly(r.date);
    const day = map.get(date) ?? { date, chapters: [] };
    day.chapters.push(refWithLabel(r));
    map.set(date, day);
  }
  return [...map.values()];
}

// ───────────── Leitura (membro) ─────────────

export interface MemberPlan {
  id: string;
  title: string;
  startDate: string;
  durationDays: number;
  days: PlanDayView[]; // somente dias publicados
}

/** Plano visível aos membros: somente a revisão publicada. Rascunhos nunca aparecem aqui. */
export async function getCurrentPublishedPlan(): Promise<MemberPlan | null> {
  const plan = await db.readingPlan.findFirst({
    where: { isCurrent: true, publishedRevisionId: { not: null } },
  });
  if (!plan?.publishedRevisionId) return null;
  const rows = await db.planRevisionChapter.findMany({ where: { revisionId: plan.publishedRevisionId } });
  return {
    id: plan.id,
    title: plan.title,
    startDate: toDateOnly(plan.startDate),
    durationDays: plan.durationDays,
    days: groupDays(rows),
  };
}

/** Dia exibido como "hoje": o da data; se não houver, o próximo publicado; senão o último. */
export function resolveReadingDay(
  days: PlanDayView[],
  today: string,
): { day: PlanDayView; isToday: boolean } | null {
  if (days.length === 0) return null;
  const exact = days.find((d) => d.date === today);
  if (exact) return { day: exact, isToday: true };
  const next = days.find((d) => d.date > today);
  return { day: next ?? days[days.length - 1], isToday: false };
}

export const dayNumber = (plan: Pick<MemberPlan, "startDate" | "durationDays">, today: string) =>
  Math.min(plan.durationDays, diffDays(plan.startDate, today) + 1);

// ───────────── Editorial (admin) ─────────────

const slugify = (s: string) =>
  s
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/(^-|-$)/g, "")
    .slice(0, 60) || "plano";

export const createPlanSchema = z.object({
  title: z.string().trim().min(1).max(90),
  startDate: z.string().refine(isDateOnly, "Data inválida").default("2027-01-01"),
});

export const saveDaySchema = z.object({
  date: z.string().refine(isDateOnly, "Data inválida"),
  lines: z.array(z.string().trim().min(1).max(60)).min(1, "Informe ao menos um capítulo.").max(40),
  title: z.string().trim().min(1).max(90).optional(),
});

export interface AdminPlanSummary {
  id: string;
  title: string;
  isCurrent: boolean;
  hasPublished: boolean;
  hasDraft: boolean;
  status: "Rascunho" | "Publicado" | "Publicado · alterações em rascunho";
  startDate: string;
  durationDays: number;
}

export async function listAdminPlans(): Promise<AdminPlanSummary[]> {
  const plans = await db.readingPlan.findMany({
    orderBy: { createdAt: "asc" },
    include: { revisions: { where: { status: "DRAFT" }, select: { id: true } } },
  });
  return plans.map((p) => {
    const hasPublished = !!p.publishedRevisionId;
    const hasDraft = p.revisions.length > 0;
    return {
      id: p.id,
      title: p.title,
      isCurrent: p.isCurrent,
      hasPublished,
      hasDraft,
      status: hasPublished ? (hasDraft ? "Publicado · alterações em rascunho" : "Publicado") : "Rascunho",
      startDate: toDateOnly(p.startDate),
      durationDays: p.durationDays,
    };
  });
}

export async function createPlan(input: z.infer<typeof createPlanSchema>, actorId: string) {
  const base = slugify(input.title);
  const exists = await db.readingPlan.count({ where: { slug: { startsWith: base } } });
  const slug = exists ? `${base}-${exists + 1}` : base;
  return db.$transaction(async (tx) => {
    const plan = await tx.readingPlan.create({
      data: { slug, title: input.title, startDate: fromDateOnly(input.startDate) },
    });
    await tx.planRevision.create({ data: { planId: plan.id, number: 1, status: "DRAFT", createdById: actorId } });
    await tx.auditLog.create({ data: { actorId, action: "plan.create", entity: "ReadingPlan", entityId: plan.id } });
    return plan;
  });
}

type Tx = Prisma.TransactionClient;

async function lockPlan(tx: Tx, planId: string) {
  const rows = await tx.$queryRaw<{ id: string }[]>`SELECT id FROM reading_plans WHERE id = ${planId} FOR UPDATE`;
  if (rows.length === 0) throw notFound("Plano");
  return tx.readingPlan.findUniqueOrThrow({ where: { id: planId } });
}

/** Garante um único rascunho por plano, copiando a revisão publicada quando existir. */
async function ensureDraft(tx: Tx, planId: string, actorId: string) {
  const plan = await lockPlan(tx, planId);
  const existing = await tx.planRevision.findFirst({ where: { planId, status: "DRAFT" } });
  if (existing) return { plan, draft: existing };
  const last = await tx.planRevision.aggregate({ where: { planId }, _max: { number: true } });
  const draft = await tx.planRevision.create({
    data: { planId, number: (last._max.number ?? 0) + 1, status: "DRAFT", createdById: actorId },
  });
  if (plan.publishedRevisionId) {
    const published = await tx.planRevisionChapter.findMany({ where: { revisionId: plan.publishedRevisionId } });
    if (published.length) {
      await tx.planRevisionChapter.createMany({
        data: published.map((c) => ({
          revisionId: draft.id,
          date: c.date,
          position: c.position,
          bookId: c.bookId,
          chapter: c.chapter,
        })),
      });
    }
  }
  return { plan, draft };
}

function assertInPlanRange(plan: { startDate: Date; durationDays: number }, date: string) {
  const start = toDateOnly(plan.startDate);
  const end = addDays(start, plan.durationDays - 1);
  if (date < start || date > end) {
    throw badRequest(`A data precisa estar entre ${start} e ${end}.`, "date_out_of_range");
  }
}

export function parseLines(lines: string[]): ChapterRef[] {
  const out: ChapterRef[] = [];
  const seen = new Set<string>();
  for (const line of lines) {
    const refs = parseChapterLine(line);
    if (!refs) throw badRequest(`Não reconheci "${line}". Use o formato "Gênesis 5", um capítulo por linha.`, "invalid_chapter");
    for (const r of refs) {
      const key = `${r.bookId}:${r.chapter}`;
      if (!seen.has(key)) {
        seen.add(key);
        out.push(r);
      }
    }
  }
  return out;
}

async function replaceDay(tx: Tx, revisionId: string, date: string, refs: ChapterRef[]) {
  const d = fromDateOnly(date);
  await tx.planRevisionChapter.deleteMany({ where: { revisionId, date: d } });
  await tx.planRevisionChapter.createMany({
    data: refs.map((r, i) => ({ revisionId, date: d, position: i + 1, bookId: r.bookId, chapter: r.chapter })),
  });
}

export async function saveDraftDay(planId: string, input: z.infer<typeof saveDaySchema>, actorId: string) {
  const refs = parseLines(input.lines);
  if (refs.length > 12) throw badRequest("Um dia aceita no máximo 12 capítulos.", "too_many_chapters");
  return db.$transaction(async (tx) => {
    const { plan, draft } = await ensureDraft(tx, planId, actorId);
    assertInPlanRange(plan, input.date);
    if (input.title && input.title !== plan.title) await tx.readingPlan.update({ where: { id: planId }, data: { title: input.title } });
    await replaceDay(tx, draft.id, input.date, refs);
    await tx.auditLog.create({
      data: { actorId, action: "plan.draft.save_day", entity: "ReadingPlan", entityId: planId, meta: { date: input.date, chapters: refs.length } },
    });
    return draft;
  });
}

/**
 * Carrega no rascunho o calendário de referência da campanha (folheto 2027), substituindo os dias do rascunho.
 * Passa pela mesma validação da importação em lote e preserva as leituras já registradas pelos membros.
 */
export async function importReferenceCalendar(planId: string, actorId: string) {
  const text = parseFolheto(CALENDARIO_2027)
    .map((d) => [d.date, ...d.refs.map((r) => formatChapterRef(r.bookId, r.chapter))].join(";"))
    .join("\n");
  const { report } = await importCalendar(planId, { text, mode: "apply" }, actorId);
  return { days: report.days.length };
}

export async function publishDraft(planId: string, actorId: string) {
  return db.$transaction(async (tx) => {
    const plan = await lockPlan(tx, planId);
    const draft = await tx.planRevision.findFirst({ where: { planId, status: "DRAFT" } });
    if (!draft) throw badRequest("Não há alterações em rascunho para publicar.", "no_draft");
    const count = await tx.planRevisionChapter.count({ where: { revisionId: draft.id } });
    if (count === 0) throw badRequest("Adicione ao menos um dia antes de publicar.", "empty_draft");
    if (plan.publishedRevisionId) {
      await tx.planRevision.update({ where: { id: plan.publishedRevisionId }, data: { status: "SUPERSEDED" } });
    }
    await tx.planRevision.update({
      where: { id: draft.id },
      data: { status: "PUBLISHED", publishedAt: new Date(), publishedById: actorId },
    });
    // Um único plano é exibido aos membros.
    await tx.readingPlan.updateMany({ where: { id: { not: planId }, isCurrent: true }, data: { isCurrent: false } });
    await tx.readingPlan.update({ where: { id: planId }, data: { isCurrent: true, publishedRevisionId: draft.id } });
    await tx.auditLog.create({
      data: { actorId, action: "plan.publish", entity: "ReadingPlan", entityId: planId, meta: { revision: draft.number, chapters: count } },
    });
    return { revision: draft.number, chapters: count };
  });
}

/** Apaga o plano com revisões e marcações dos membros (cascade). O plano exibido aos membros não pode ser apagado. */
export async function deletePlan(planId: string, actorId: string) {
  return db.$transaction(async (tx) => {
    const plan = await lockPlan(tx, planId);
    if (plan.isCurrent) throw badRequest("Este é o plano exibido aos membros. Publique outro plano antes de apagá-lo.", "plan_current");
    const progress = await tx.readingProgress.count({ where: { planId } });
    await tx.readingPlan.delete({ where: { id: planId } });
    await tx.auditLog.create({
      data: { actorId, action: "plan.delete", entity: "ReadingPlan", entityId: planId, meta: { title: plan.title, progress } },
    });
  });
}

export interface AdminPlanDay extends PlanDayView {
  state: "draft" | "published";
}

/** Dias de edição: o rascunho (se houver), senão a revisão publicada. */
export async function getAdminPlanDetail(planId: string): Promise<{ plan: AdminPlanSummary; days: AdminPlanDay[]; revisionStatus: RevisionStatus | null } | null> {
  const summaries = await listAdminPlans();
  const plan = summaries.find((p) => p.id === planId);
  if (!plan) return null;
  const rev = await db.planRevision.findFirst({
    where: { planId, status: plan.hasDraft ? "DRAFT" : "PUBLISHED" },
    orderBy: { number: "desc" },
  });
  const rows = rev ? await db.planRevisionChapter.findMany({ where: { revisionId: rev.id } }) : [];
  const state = plan.hasDraft ? "draft" : "published";
  return {
    plan,
    days: groupDays(rows).map((d) => ({ ...d, state })),
    revisionStatus: rev?.status ?? null,
  };
}

export const importSchema = z.object({ text: z.string().min(2).max(500_000), mode: z.enum(["preview", "apply"]) });

/**
 * Prévia ou aplicação de um calendário em lote no RASCUNHO do plano. A aplicação só acontece sem linhas
 * inválidas, datas repetidas ou datas fora do período. As leituras já registradas pelos membros não são
 * tocadas (a chave do progresso é data + livro + capítulo); publicar apenas troca o que cada dia exibe.
 */
export async function importCalendar(planId: string, input: z.infer<typeof importSchema>, actorId: string): Promise<{ report: ImportReport; applied: boolean }> {
  const plan = await db.readingPlan.findUnique({ where: { id: planId } });
  if (!plan) throw notFound("Plano");
  const report = parseCalendar(input.text, { startDate: toDateOnly(plan.startDate), durationDays: plan.durationDays });
  if (input.mode === "preview") return { report, applied: false };
  if (report.issues.length || report.outOfRange.length || report.days.length === 0) {
    throw badRequest("Corrija as linhas inválidas antes de aplicar. Veja o relatório da prévia.", "import_has_errors");
  }
  await db.$transaction(async (tx) => {
    const { draft } = await ensureDraft(tx, planId, actorId);
    await tx.planRevisionChapter.deleteMany({ where: { revisionId: draft.id } });
    await tx.planRevisionChapter.createMany({
      data: report.days.flatMap((d) => d.refs.map((r, i) => ({ revisionId: draft.id, date: fromDateOnly(d.date), position: i + 1, bookId: r.bookId, chapter: r.chapter }))),
    });
    await tx.auditLog.create({ data: { actorId, action: "plan.draft.import", entity: "ReadingPlan", entityId: planId, meta: { days: report.days.length, missing: report.missingDates.length } } });
  });
  return { report, applied: true };
}
