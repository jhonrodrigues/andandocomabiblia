import "server-only";
import { z } from "zod";
import type { ContentKind, VideoAssetStatus } from "@prisma/client";
import { db } from "@/lib/db";
import { badRequest } from "@/lib/http";
import { fromDateOnly, isDateOnly, toDateOnly } from "@/lib/dates";
import { whatsappInvite, youtubeId } from "./youtube";
import { DEFAULT_COMMUNITY, getSetting, setSetting, type CommunitySetting } from "@/modules/settings";
import { parseLocalVideoRef } from "@/modules/video/contracts";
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
  image?: string | null;
  videoId?: string;
  localVideoId?: string;
}

const LIMITS: Record<ContentKind, number> = { DEVOTIONAL: 5000, VIDEO: 400, VERSE: 220, PRAYER: 2000 };

function validate(input: z.infer<typeof saveContentSchema>) {
  if (input.body.length > LIMITS[input.kind]) throw badRequest(`Texto longo demais (máximo ${LIMITS[input.kind]} caracteres).`, "too_long");
  if (input.kind === "VIDEO" && !youtubeId(input.body) && !parseLocalVideoRef(input.body)) throw badRequest("Insira um link válido do YouTube ou envie um vídeo.", "invalid_video");
}

export async function saveContent(actorId: string, input: z.infer<typeof saveContentSchema>) {
  validate(input);
  const localId = input.kind === "VIDEO" ? parseLocalVideoRef(input.body) : null;
  if (localId) {
    const asset = await db.videoAsset.findFirst({ where: { id: localId, date: fromDateOnly(input.date), status: "READY" }, select: { id: true } });
    if (!asset) throw badRequest("O vídeo ainda não está pronto ou pertence a outra data.", "video_not_ready");
  }
  const date = fromDateOnly(input.date);
  const key = { date_kind: { date, kind: input.kind } };
  if (input.kind !== "VERSE" && input.image) throw badRequest("A imagem é permitida apenas para versículos.", "invalid_image");
  const current = input.kind === "VERSE" && input.image === undefined
    ? await db.dailyContent.findUnique({ where: key, select: { draftTitle: true, draftImage: true, publishedImage: true } })
    : null;
  const image = input.kind !== "VERSE" ? null : input.image === undefined
    ? (current?.draftTitle ? current.draftImage : current?.publishedImage) ?? null
    : input.image ? await normalizeVerseImage(input.image) : null;
  const now = new Date();
  if (input.intent === "schedule") {
    if (!input.scheduledAt) throw badRequest("Informe a data e a hora do agendamento.", "missing_schedule");
    if (new Date(input.scheduledAt) <= now) throw badRequest("O agendamento precisa estar no futuro.", "schedule_past");
  }
  const draft = { draftTitle: input.title, draftBody: input.body, draftEdition: input.edition || null, draftImage: image, updatedById: actorId };
  if (input.intent === "publish") {
    await db.dailyContent.upsert({
      where: key,
      create: { date, kind: input.kind, publishedTitle: input.title, publishedBody: input.body, publishedEdition: input.edition || null, publishedImage: image, publishedAt: now, updatedById: actorId },
      update: { publishedTitle: input.title, publishedBody: input.body, publishedEdition: input.edition || null, publishedImage: image, publishedAt: now, draftTitle: null, draftBody: null, draftEdition: null, draftImage: null, scheduledAt: null, updatedById: actorId },
    });
  } else {
    const scheduledAt = input.intent === "schedule" ? new Date(input.scheduledAt!) : null;
    await db.dailyContent.upsert({ where: key, create: { date, kind: input.kind, ...draft, scheduledAt }, update: { ...draft, scheduledAt } });
  }
  await db.auditLog.create({ data: { actorId, action: `content.${input.intent}`, entity: "DailyContent", entityId: `${input.date}:${input.kind}` } });
}

/** Publica rascunhos agendados cujo horário já passou. Idempotente. */
export async function promoteDue(now = new Date()) {
  const due = await db.dailyContent.findMany({ where: { scheduledAt: { lte: now }, draftTitle: { not: null } } });
  for (const c of due) {
    await db.dailyContent.updateMany({
      where: { id: c.id, scheduledAt: { lte: now } },
      data: { publishedTitle: c.draftTitle, publishedBody: c.draftBody, publishedEdition: c.draftEdition, publishedImage: c.draftImage, publishedAt: now, draftTitle: null, draftBody: null, draftEdition: null, draftImage: null, scheduledAt: null },
    });
  }
}

export async function getPublished(date: string, kind: ContentKind): Promise<PublishedContent | null> {
  await promoteDue();
  const c = await db.dailyContent.findUnique({
    where: { date_kind: { date: fromDateOnly(date), kind } },
    select: { publishedTitle: true, publishedBody: true, publishedEdition: true, publishedImage: true, publishedAt: true },
  });
  if (!c?.publishedTitle || !c.publishedBody || !c.publishedAt) return null;
  const localVideoId = kind === "VIDEO" ? parseLocalVideoRef(c.publishedBody) : null;
  return { title: c.publishedTitle, body: c.publishedBody, edition: c.publishedEdition, ...(kind === "VERSE" ? { image: c.publishedImage } : {}), ...(kind === "VIDEO" ? { videoId: youtubeId(c.publishedBody), ...(localVideoId ? { localVideoId } : {}) } : {}) };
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
        ? { draftTitle: null, draftBody: null, draftEdition: null, draftImage: null, scheduledAt: null, updatedById: actorId }
        : { publishedTitle: null, publishedBody: null, publishedEdition: null, publishedImage: null, publishedAt: null, updatedById: actorId },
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
