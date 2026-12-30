import "server-only";
import { z } from "zod";
import type { ContentKind, Prisma, VideoAssetStatus } from "@prisma/client";
import { db } from "@/lib/db";
import { badRequest } from "@/lib/http";
import { fromDateOnly, isDateOnly, toDateOnly } from "@/lib/dates";
import { whatsappInvite, youtubeId } from "./youtube";
import { DEFAULT_COMMUNITY, getSetting, setSetting, type CommunitySetting } from "@/modules/settings";
import { parseLocalVideoRef } from "@/modules/video/contracts";
import { CONTENT_KINDS, CONTENT_LIMITS } from "./labels";
import { normalizeVerseImage } from "./verse-image";

export const saveContentSchema = z.object({
  date: z.string().refine(isDateOnly, "Data inválida"),
  kind: z.enum(["DEVOTIONAL", "VIDEO", "VERSE", "PRAYER"]),
  title: z.string().trim().min(1).max(90),
  body: z.string().trim().min(1).max(5000),
  edition: z.string().trim().max(20).optional().nullable(),
  image: z.string().max(2_800_000).optional().nullable(),
  intent: z.enum(["draft", "publish", "schedule"]),
  scheduledAt: z.string().datetime().optional(), // ISO com fuso
});

export interface PublishedContent {
  title: string;
  body: string;
  edition: string | null;
  author: string | null;
  image?: string | null;
  videoId?: string;
  localVideoId?: string;
}

function validate(input: z.infer<typeof saveContentSchema>) {
  if (input.body.length > CONTENT_LIMITS[input.kind]) throw badRequest(`Texto longo demais (máximo ${CONTENT_LIMITS[input.kind]} caracteres).`, "too_long");
  if (input.kind === "VIDEO" && !youtubeId(input.body) && !parseLocalVideoRef(input.body)) throw badRequest("Insira um link válido do YouTube ou envie um vídeo.", "invalid_video");
}

/** `authorId` é o pastor que escreveu; sem ele, a correção da equipe mantém o autor da versão em edição. */
export async function saveContent(actorId: string, input: z.infer<typeof saveContentSchema>, authorId?: string, client: Prisma.TransactionClient = db) {
  validate(input);
  const date = fromDateOnly(input.date);
  const key = { date_kind: { date, kind: input.kind } };
  if (input.kind !== "VERSE" && input.image) throw badRequest("A imagem é permitida apenas para versículos.", "invalid_image");
  const current = await client.dailyContent.findUnique({ where: key, select: { draftTitle: true, draftImage: true, publishedImage: true, draftAuthorId: true, publishedAuthorId: true, scheduledAt: true } });
  const localId = input.kind === "VIDEO" ? parseLocalVideoRef(input.body) : null;
  if (localId) {
    // Rascunho aceita vídeo ainda em preparo; o que vai ao ar (agora ou por agendamento) precisa estar pronto.
    const statuses: VideoAssetStatus[] = input.intent === "draft" && !current?.scheduledAt ? ["QUEUED", "PROCESSING", "READY"] : ["READY"];
    const asset = await client.videoAsset.findFirst({ where: { id: localId, date, status: { in: statuses } }, select: { id: true } });
    if (!asset) throw badRequest("O vídeo ainda não está pronto ou pertence a outra data.", "video_not_ready");
  }
  const author = authorId ?? (current?.draftTitle ? current.draftAuthorId : current?.publishedAuthorId) ?? null;
  const image = input.kind !== "VERSE" ? null : input.image === undefined
    ? (current?.draftTitle ? current.draftImage : current?.publishedImage) ?? null
    : input.image ? await normalizeVerseImage(input.image) : null;
  const now = new Date();
  if (input.intent === "schedule") {
    if (!input.scheduledAt) throw badRequest("Informe a data e a hora do agendamento.", "missing_schedule");
    if (new Date(input.scheduledAt) <= now) throw badRequest("O agendamento precisa estar no futuro.", "schedule_past");
  }
  const draft = { draftTitle: input.title, draftBody: input.body, draftEdition: input.edition || null, draftImage: image, draftAuthorId: author, updatedById: actorId };
  if (input.intent === "publish") {
    await client.dailyContent.upsert({
      where: key,
      create: { date, kind: input.kind, publishedTitle: input.title, publishedBody: input.body, publishedEdition: input.edition || null, publishedImage: image, publishedAuthorId: author, publishedAt: now, updatedById: actorId },
      update: { publishedTitle: input.title, publishedBody: input.body, publishedEdition: input.edition || null, publishedImage: image, publishedAuthorId: author, publishedAt: now, draftTitle: null, draftBody: null, draftEdition: null, draftImage: null, draftAuthorId: null, scheduledAt: null, updatedById: actorId },
    });
  } else {
    // Salvar rascunho não cancela um agendamento existente: o salvamento é automático.
    const scheduledAt = input.intent === "schedule" ? new Date(input.scheduledAt!) : undefined;
    await client.dailyContent.upsert({ where: key, create: { date, kind: input.kind, ...draft, scheduledAt }, update: { ...draft, scheduledAt } });
  }
  await client.auditLog.create({ data: { actorId, action: `content.${input.intent}`, entity: "DailyContent", entityId: `${input.date}:${input.kind}` } });
}

/** Copia os rascunhos selecionados para a versão publicada. Idempotente: cada linha só muda se ainda atender ao filtro. */
export async function publishDrafts(where: Prisma.DailyContentWhereInput, now = new Date(), client: Prisma.TransactionClient = db) {
  const due = await client.dailyContent.findMany({ where: { ...where, draftTitle: { not: null } } });
  for (const c of due) {
    await client.dailyContent.updateMany({
      where: { ...where, id: c.id },
      data: { publishedTitle: c.draftTitle, publishedBody: c.draftBody, publishedEdition: c.draftEdition, publishedImage: c.draftImage, publishedAuthorId: c.draftAuthorId, publishedAt: now, draftTitle: null, draftBody: null, draftEdition: null, draftImage: null, draftAuthorId: null, scheduledAt: null },
    });
  }
}

/** Publica rascunhos agendados cujo horário já passou. */
export const promoteDue = (now = new Date()) => publishDrafts({ scheduledAt: { lte: now } }, now);

/** Um dia só sai completo: versículo, vídeo pronto, devocional e oração. */
export async function assertDayComplete(client: Prisma.TransactionClient, date: string, { allowCorrection = false } = {}) {
  const rows = await client.dailyContent.findMany({ where: { date: fromDateOnly(date) }, select: { kind: true, draftTitle: true, draftBody: true, publishedTitle: true, publishedBody: true } });
  const filled = rows.filter((r) => r.draftTitle || r.publishedTitle);
  const video = filled.find((r) => r.kind === "VIDEO");
  const localId = video ? parseLocalVideoRef((video.draftTitle ? video.draftBody : video.publishedBody) ?? "") : null;
  if (localId && !(await client.videoAsset.count({ where: { id: localId, status: "READY" } }))) {
    throw badRequest("O vídeo ainda está sendo preparado. Aguarde ficar pronto.", "video_not_ready");
  }
  // Dia que já estava no ar incompleto (antes desta regra) ainda pode ser corrigido pela equipe.
  if (allowCorrection && rows.some((r) => r.publishedTitle)) return;
  if (filled.length < CONTENT_KINDS.length) throw badRequest("Complete versículo, vídeo, devocional e oração antes de continuar.", "day_incomplete");
}

export async function publishDay(actorId: string, date: string) {
  await db.$transaction(async (tx) => {
    await assertDayComplete(tx, date, { allowCorrection: true });
    await publishDrafts({ date: fromDateOnly(date) }, new Date(), tx);
    await tx.auditLog.create({ data: { actorId, action: "content.publish_day", entity: "DailyContent", entityId: date } });
  });
}

export async function getPublished(date: string, kind: ContentKind): Promise<PublishedContent | null> {
  await promoteDue();
  const c = await db.dailyContent.findUnique({
    where: { date_kind: { date: fromDateOnly(date), kind } },
    select: { publishedTitle: true, publishedBody: true, publishedEdition: true, publishedImage: true, publishedAt: true, publishedAuthor: { select: { name: true } } },
  });
  if (!c?.publishedTitle || !c.publishedBody || !c.publishedAt) return null;
  const localVideoId = kind === "VIDEO" ? parseLocalVideoRef(c.publishedBody) : null;
  return { title: c.publishedTitle, body: c.publishedBody, edition: c.publishedEdition, author: c.publishedAuthor?.name ?? null, ...(kind === "VERSE" ? { image: c.publishedImage } : {}), ...(kind === "VIDEO" ? { videoId: youtubeId(c.publishedBody), ...(localVideoId ? { localVideoId } : {}) } : {}) };
}

/** Dias anteriores a `today` com algo publicado, do mais recente ao mais antigo. O título é o da reflexão ou, sem ela, o da próxima parte disponível. */
export async function listPastDays(today: string): Promise<{ date: string; title: string }[]> {
  await promoteDue();
  const rows = await db.dailyContent.findMany({
    where: { date: { lt: fromDateOnly(today) }, publishedTitle: { not: null }, publishedAt: { not: null } },
    select: { date: true, kind: true, publishedTitle: true },
  });
  const order: ContentKind[] = ["DEVOTIONAL", "VIDEO", "PRAYER", "VERSE"];
  const days = new Map<string, string>();
  for (const row of rows.sort((a, b) => order.indexOf(a.kind) - order.indexOf(b.kind))) {
    const date = toDateOnly(row.date);
    if (!days.has(date)) days.set(date, row.publishedTitle!);
  }
  return [...days].map(([date, title]) => ({ date, title })).sort((a, b) => b.date.localeCompare(a.date));
}

export async function getAdminEntries(date: string) {
  await promoteDue();
  const rows = await db.dailyContent.findMany({ where: { date: fromDateOnly(date) } });
  const out: Record<string, { status: "Rascunho" | "Agendado" | "Publicado" | "Sem conteúdo"; title: string; body: string; edition: string; image: string | null; scheduledAt: string | null; hasPublished: boolean; hasDraft: boolean }> = {};
  for (const kind of ["DEVOTIONAL", "VIDEO", "VERSE", "PRAYER"] as const) {
    const c = rows.find((r) => r.kind === kind);
    const hasDraft = !!c?.draftTitle;
    out[kind] = {
      status: !c ? "Sem conteúdo" : c.scheduledAt && hasDraft ? "Agendado" : hasDraft ? "Rascunho" : c.publishedAt ? "Publicado" : "Sem conteúdo",
      title: (hasDraft ? c?.draftTitle : c?.publishedTitle) ?? "",
      body: (hasDraft ? c?.draftBody : c?.publishedBody) ?? "",
      edition: (hasDraft ? c?.draftEdition : c?.publishedEdition) ?? "",
      image: (hasDraft ? c?.draftImage : c?.publishedImage) ?? null,
      scheduledAt: c?.scheduledAt?.toISOString() ?? null,
      hasPublished: !!c?.publishedAt,
      hasDraft,
    };
  }
  return out;
}

export interface CalendarItem {
  title: string;
  published: boolean;
  draft: boolean;
  scheduled: boolean;
  uploadStatus?: VideoAssetStatus;
}

export interface CalendarDay {
  date: string;
  items: Partial<Record<ContentKind, CalendarItem>>;
}

/** Consulta somente o mês solicitado, incluindo dias sem conteúdo. */
export async function getAdminCalendar(month: string): Promise<CalendarDay[]> {
  if (!/^\d{4}-\d{2}$/.test(month) || !isDateOnly(`${month}-01`)) throw badRequest("Mês inválido.", "invalid_month");
  const start = fromDateOnly(`${month}-01`);
  const next = new Date(start);
  next.setUTCMonth(next.getUTCMonth() + 1);
  await promoteDue();
  const [rows, uploads] = await Promise.all([
    db.dailyContent.findMany({ where: { date: { gte: start, lt: next } }, orderBy: { date: "asc" }, select: { date: true, kind: true, draftTitle: true, publishedTitle: true, publishedAt: true, scheduledAt: true } }),
    db.videoAsset.findMany({ where: { date: { gte: start, lt: next } }, orderBy: { createdAt: "desc" }, distinct: ["date"], select: { date: true, status: true } }),
  ]);
  const days: CalendarDay[] = [];
  for (let day = new Date(start); day < next; day.setUTCDate(day.getUTCDate() + 1)) days.push({ date: toDateOnly(day), items: {} });
  for (const row of rows) {
    const hasDraft = !!row.draftTitle;
    const published = !!row.publishedAt && !!row.publishedTitle;
    if (!hasDraft && !published) continue;
    const target = days.find((d) => d.date === toDateOnly(row.date));
    if (target) target.items[row.kind] = { title: (hasDraft ? row.draftTitle : row.publishedTitle) ?? "", draft: hasDraft, published, scheduled: hasDraft && !!row.scheduledAt };
  }
  // Um upload convertido ainda precisa ser selecionado e salvo: mostrar isso evita parecer que se perdeu.
  for (const upload of uploads) {
    const target = days.find((d) => d.date === toDateOnly(upload.date));
    if (target && !target.items.VIDEO) {
      target.items.VIDEO = { title: "Vídeo enviado para esta data", draft: false, published: false, scheduled: false, uploadStatus: upload.status };
    }
  }
  return days;
}

export const deleteContentSchema = z.object({
  date: z.string().refine(isDateOnly),
  kind: z.enum(["DEVOTIONAL", "VIDEO", "VERSE", "PRAYER"]),
  version: z.enum(["draft", "published"]),
});

/** Remove apenas a versão escolhida; arquivos de vídeo ficam preservados no volume. */
export async function deleteContentVersion(actorId: string, input: z.infer<typeof deleteContentSchema>) {
  const isDraft = input.version === "draft";
  await db.$transaction(async (tx) => {
    const changed = await tx.dailyContent.updateMany({
      where: { date: fromDateOnly(input.date), kind: input.kind, ...(isDraft ? { draftTitle: { not: null } } : { publishedAt: { not: null } }) },
      data: isDraft
        ? { draftTitle: null, draftBody: null, draftEdition: null, draftImage: null, draftAuthorId: null, scheduledAt: null, updatedById: actorId }
        : { publishedTitle: null, publishedBody: null, publishedEdition: null, publishedImage: null, publishedAuthorId: null, publishedAt: null, updatedById: actorId },
    });
    if (!changed.count) throw badRequest("Esta versão não está mais disponível. Atualize a página.", "content_missing");
    await tx.auditLog.create({ data: { actorId, action: isDraft ? "content.discard_draft" : "content.unpublish", entity: "DailyContent", entityId: `${input.date}:${input.kind}` } });
  });
}

// ───────── Comunidade ─────────

export const communitySchema = z.object({
  title: z.string().trim().min(1).max(90),
  url: z.string().trim().max(400).optional().default(""),
  description: z.string().trim().min(1).max(350),
});

export const getCommunity = () => getSetting<CommunitySetting>("community", DEFAULT_COMMUNITY);

export async function saveCommunity(actorId: string, input: z.infer<typeof communitySchema>) {
  const url = input.url ? whatsappInvite(input.url) : "";
  if (input.url && !url) throw badRequest("Cole o link de convite do WhatsApp iniciado por https://chat.whatsapp.com/.", "invalid_invite");
  await setSetting("community", { title: input.title, url, description: input.description });
  await db.auditLog.create({ data: { actorId, action: "community.update", entity: "Setting", entityId: "community" } });
}

export { toDateOnly };
