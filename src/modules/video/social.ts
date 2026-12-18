import "server-only";
import { z } from "zod";
import { db } from "@/lib/db";
import { campaignToday } from "@/lib/campaign";
import { fromDateOnly, isDateOnly, toDateOnly } from "@/lib/dates";
import { HttpError, badRequest, notFound } from "@/lib/http";
import { hit } from "@/lib/rate-limit";
import { getPublished } from "@/modules/content/service";

/** Denúncias de membros distintos que ocultam o comentário até a equipe revisar. */
export const REPORT_HIDE_THRESHOLD = 3;
export const COMMENT_MAX = 500;
const COMMENT_RATE = { max: 6, windowMs: 60_000 };
const PAGE_SIZE = 20;

export const dateInput = z.string().refine(isDateOnly, "Data inválida");
export const likeSchema = z.object({ date: dateInput, liked: z.boolean() });
export const saveSchema = z.object({ date: dateInput, saved: z.boolean() });
export const commentSchema = z.object({ date: dateInput, body: z.string() });
export const moderationSchema = z.object({ action: z.enum(["hide", "show", "delete"]) });

/** "Maria Souza" → "Maria S.": o nome completo só aparece para a equipe. */
export function publicName(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (!parts.length) return "Membro";
  if (parts.length === 1) return parts[0];
  return `${parts[0]} ${parts[parts.length - 1][0].toUpperCase()}.`;
}

/** Comentários que este membro pode ver: sem os ocultos e sem os de quem ele bloqueou. */
const visibleTo = (viewerId: string, videoKey: string) => ({ videoKey, hidden: false, user: { blocksReceived: { none: { blockerId: viewerId } } } });

/** Identifica o vídeo publicado no dia. Datas futuras ou sem vídeo publicado não existem para o membro. */
async function resolveVideo(date: string, today: string) {
  if (!isDateOnly(date) || date > today) throw notFound("Vídeo");
  const video = await getPublished(date, "VIDEO");
  const key = video?.localVideoId ? `local:${video.localVideoId}` : video?.videoId ? `yt:${video.videoId}` : null;
  if (!video || !key) throw notFound("Vídeo");
  return { key, title: video.title };
}

export async function getSocialState(userId: string, date: string, today = campaignToday()) {
  const { key } = await resolveVideo(date, today);
  const [likes, liked, saved, comments] = await Promise.all([
    db.videoLike.count({ where: { videoKey: key } }),
    db.videoLike.count({ where: { videoKey: key, userId } }),
    db.videoSave.count({ where: { videoKey: key, userId } }),
    db.videoComment.count({ where: visibleTo(userId, key) }),
  ]);
  return { likes, liked: liked > 0, saved: saved > 0, comments };
}

export async function setLike(userId: string, date: string, liked: boolean, today = campaignToday()) {
  const { key } = await resolveVideo(date, today);
  if (liked) await db.videoLike.upsert({ where: { userId_videoKey: { userId, videoKey: key } }, create: { userId, videoKey: key }, update: {} });
  else await db.videoLike.deleteMany({ where: { userId, videoKey: key } });
  return { liked, likes: await db.videoLike.count({ where: { videoKey: key } }) };
}

export async function setSave(userId: string, date: string, saved: boolean, today = campaignToday()) {
  const { key, title } = await resolveVideo(date, today);
  if (saved) {
    await db.videoSave.upsert({
      where: { userId_videoKey: { userId, videoKey: key } },
      create: { userId, videoKey: key, date: fromDateOnly(date), title },
      update: {},
    });
  } else await db.videoSave.deleteMany({ where: { userId, videoKey: key } });
  return { saved };
}

export async function listSavedVideos(userId: string) {
  const rows = await db.videoSave.findMany({ where: { userId }, orderBy: [{ createdAt: "desc" }, { id: "desc" }], take: 200 });
  return rows.map((r) => ({ id: r.id, date: toDateOnly(r.date), title: r.title, savedAt: r.createdAt.toISOString() }));
}

export interface CommentView {
  id: string;
  author: string;
  body: string;
  createdAt: string;
  mine: boolean;
}

const toView = (c: { id: string; userId: string; body: string; createdAt: Date; user: { name: string } }, viewerId: string): CommentView => ({
  id: c.id,
  author: publicName(c.user.name),
  body: c.body,
  createdAt: c.createdAt.toISOString(),
  mine: c.userId === viewerId,
});

export async function listComments(viewerId: string, date: string, opts: { before?: string; limit?: number; today?: string } = {}) {
  const { key } = await resolveVideo(date, opts.today ?? campaignToday());
  const limit = Math.min(Math.max(opts.limit ?? PAGE_SIZE, 1), 50);
  const before = opts.before ? new Date(opts.before) : null;
  if (before && Number.isNaN(before.getTime())) throw badRequest("Cursor inválido.", "invalid_cursor");
  const [rows, total] = await Promise.all([
    db.videoComment.findMany({
      where: { ...visibleTo(viewerId, key), ...(before ? { createdAt: { lt: before } } : {}) },
      orderBy: [{ createdAt: "desc" }, { id: "desc" }],
      take: limit + 1,
      include: { user: { select: { name: true } } },
    }),
    db.videoComment.count({ where: visibleTo(viewerId, key) }),
  ]);
  const page = rows.slice(0, limit);
  return {
    items: page.map((c) => toView(c, viewerId)),
    total,
    nextBefore: rows.length > limit ? page[page.length - 1].createdAt.toISOString() : null,
  };
}

export async function addComment(userId: string, date: string, rawBody: string, today = campaignToday()): Promise<CommentView> {
  const body = rawBody.trim();
  if (!body) throw badRequest("Escreva algo antes de enviar.", "empty_comment");
  if (body.length > COMMENT_MAX) throw badRequest(`O comentário pode ter até ${COMMENT_MAX} caracteres.`, "comment_too_long");
  const { key } = await resolveVideo(date, today);
  const limit = await hit(`video-comment:${userId}`, COMMENT_RATE.max, COMMENT_RATE.windowMs);
  if (!limit.allowed) throw new HttpError(429, "rate_limited", `Muitos comentários seguidos. Tente de novo em ${limit.retryAfterSec} s.`);
  const created = await db.videoComment.create({ data: { userId, videoKey: key, body }, include: { user: { select: { name: true } } } });
  return toView(created, userId);
}

export async function deleteOwnComment(userId: string, commentId: string) {
  const { count } = await db.videoComment.deleteMany({ where: { id: commentId, userId } });
  if (!count) throw notFound("Comentário");
}

export async function reportComment(userId: string, commentId: string) {
  const comment = await db.videoComment.findUnique({ where: { id: commentId }, select: { id: true, userId: true, hidden: true } });
  if (!comment || comment.hidden) throw notFound("Comentário");
  if (comment.userId === userId) throw badRequest("Você não pode denunciar o seu próprio comentário.", "own_comment");
  await db.videoCommentReport.upsert({ where: { commentId_userId: { commentId, userId } }, create: { commentId, userId }, update: {} });
  const reports = await db.videoCommentReport.count({ where: { commentId } });
  if (reports < REPORT_HIDE_THRESHOLD) return { reported: true, hidden: false };
  await db.videoComment.updateMany({ where: { id: commentId, hidden: false }, data: { hidden: true, hiddenAt: new Date(), hiddenById: null } });
  return { reported: true, hidden: true };
}

/** Bloqueia o autor a partir do comentário: o app nunca recebe o id de outra pessoa. */
export async function blockCommentAuthor(userId: string, commentId: string) {
  const comment = await db.videoComment.findUnique({ where: { id: commentId }, select: { userId: true, hidden: true } });
  if (!comment || comment.hidden) throw notFound("Comentário");
  if (comment.userId === userId) throw badRequest("Você não pode bloquear a si mesmo.", "own_comment");
  const pair = { blockerId: userId, blockedId: comment.userId };
  await db.userBlock.upsert({ where: { blockerId_blockedId: pair }, create: pair, update: {} });
}

export async function listBlocks(userId: string) {
  const rows = await db.userBlock.findMany({ where: { blockerId: userId }, orderBy: [{ createdAt: "desc" }, { id: "desc" }], include: { blocked: { select: { name: true } } } });
  return rows.map((b) => ({ id: b.id, name: publicName(b.blocked.name) }));
}

export async function removeBlock(userId: string, blockId: string) {
  await db.userBlock.deleteMany({ where: { id: blockId, blockerId: userId } });
}

export async function listModeration(filter: "pending" | "all") {
  const rows = await db.videoComment.findMany({
    where: filter === "pending" ? { OR: [{ hidden: true }, { reports: { some: {} } }] } : {},
    orderBy: [{ createdAt: "desc" }, { id: "desc" }],
    take: 100,
    include: { user: { select: { name: true } }, _count: { select: { reports: true } } },
  });
  return rows.map((c) => ({
    id: c.id,
    author: c.user.name,
    body: c.body,
    hidden: c.hidden,
    autoHidden: c.hidden && !c.hiddenById,
    reports: c._count.reports,
    createdAt: c.createdAt.toISOString(),
  }));
}

export async function moderateComment(actorId: string, commentId: string, action: "hide" | "show" | "delete") {
  await db.$transaction(async (tx) => {
    const found = await tx.videoComment.findUnique({ where: { id: commentId }, select: { id: true } });
    if (!found) throw notFound("Comentário");
    if (action === "delete") await tx.videoComment.delete({ where: { id: commentId } });
    else if (action === "hide") await tx.videoComment.update({ where: { id: commentId }, data: { hidden: true, hiddenAt: new Date(), hiddenById: actorId } });
    else {
      // Restaurar encerra a denúncia: sem isso, uma nova denúncia o ocultaria de novo na hora.
      await tx.videoCommentReport.deleteMany({ where: { commentId } });
      await tx.videoComment.update({ where: { id: commentId }, data: { hidden: false, hiddenAt: null, hiddenById: null } });
    }
    await tx.auditLog.create({ data: { actorId, action: `video.comment.${action}`, entity: "VideoComment", entityId: commentId } });
  });
}
