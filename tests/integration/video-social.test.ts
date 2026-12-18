import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { randomUUID } from "node:crypto";
import { db } from "@/lib/db";
import { fromDateOnly } from "@/lib/dates";
import {
  REPORT_HIDE_THRESHOLD,
  addComment,
  blockCommentAuthor,
  deleteOwnComment,
  getSocialState,
  listBlocks,
  listComments,
  listModeration,
  listSavedVideos,
  moderateComment,
  publicName,
  removeBlock,
  reportComment,
  setLike,
  setSave,
} from "@/modules/video/social";

const DAY = "2103-03-03";
const FUTURE = "2103-03-04";
const EMPTY = "2103-03-02";
const today = DAY;
const tag = randomUUID().slice(0, 8);
const emails = ["a", "b", "c", "d"].map((n) => `social-${n}-${tag}@teste.local`);
const users: { id: string; name: string }[] = [];

beforeAll(async () => {
  const names = ["Maria Souza", "João", "Ana Paula Lima", "Pedro Alves"];
  for (let i = 0; i < emails.length; i++) {
    const u = await db.user.create({ data: { email: emails[i], name: names[i], passwordHash: "x" } });
    users.push({ id: u.id, name: u.name });
  }
  await db.dailyContent.deleteMany({ where: { date: { in: [fromDateOnly(DAY), fromDateOnly(FUTURE)] }, kind: "VIDEO" } });
  for (const date of [DAY, FUTURE]) {
    await db.dailyContent.create({
      data: { date: fromDateOnly(date), kind: "VIDEO", publishedTitle: `Vídeo ${date}`, publishedBody: "https://www.youtube.com/watch?v=M7lc1UVf-VE", publishedAt: new Date() },
    });
  }
});

afterAll(async () => {
  const ids = users.map((u) => u.id);
  await db.rateLimitHit.deleteMany({ where: { key: { startsWith: "video-comment:" } } });
  await db.auditLog.deleteMany({ where: { actorId: { in: ids } } });
  await db.dailyContent.deleteMany({ where: { date: { in: [fromDateOnly(DAY), fromDateOnly(FUTURE)] }, kind: "VIDEO" } });
  await db.user.deleteMany({ where: { id: { in: ids } } });
  await db.$disconnect();
});

describe("nome público", () => {
  it("mostra nome e inicial do sobrenome", () => {
    expect(publicName("Maria Souza")).toBe("Maria S.");
    expect(publicName("Ana Paula Lima")).toBe("Ana L.");
    expect(publicName("João")).toBe("João");
    expect(publicName("  ")).toBe("Membro");
  });
});

describe("curtir e salvar", () => {
  it("curte e descurte sem duplicar, somando entre membros", async () => {
    const [a, b] = users;
    expect(await setLike(a.id, DAY, true, today)).toEqual({ liked: true, likes: 1 });
    expect(await setLike(a.id, DAY, true, today)).toEqual({ liked: true, likes: 1 });
    expect(await setLike(b.id, DAY, true, today)).toEqual({ liked: true, likes: 2 });
    expect(await setLike(a.id, DAY, false, today)).toEqual({ liked: false, likes: 1 });
    expect(await setLike(a.id, DAY, false, today)).toEqual({ liked: false, likes: 1 });
    const state = await getSocialState(b.id, DAY, today);
    expect(state).toMatchObject({ liked: true, likes: 1, saved: false, comments: 0 });
  });

  it("não aceita dia sem vídeo publicado nem data futura", async () => {
    await expect(setLike(users[0].id, EMPTY, true, today)).rejects.toMatchObject({ status: 404 });
    await expect(setLike(users[0].id, FUTURE, true, today)).rejects.toMatchObject({ status: 404 });
    await expect(setSave(users[0].id, FUTURE, true, today)).rejects.toMatchObject({ status: 404 });
  });

  it("salva e remove, listando data e título do momento", async () => {
    const a = users[0];
    expect(await setSave(a.id, DAY, true, today)).toEqual({ saved: true });
    expect(await setSave(a.id, DAY, true, today)).toEqual({ saved: true });
    const list = await listSavedVideos(a.id);
    expect(list).toHaveLength(1);
    expect(list[0]).toMatchObject({ date: DAY, title: `Vídeo ${DAY}` });
    expect(await setSave(a.id, DAY, false, today)).toEqual({ saved: false });
    expect(await listSavedVideos(a.id)).toHaveLength(0);
    expect(await listSavedVideos(users[1].id)).toHaveLength(0);
  });
});

describe("comentários", () => {
  it("valida o texto, aplica limite e lista do mais novo ao mais antigo", async () => {
    const [a, b] = users;
    await expect(addComment(a.id, DAY, "   ", today)).rejects.toMatchObject({ status: 400 });
    await expect(addComment(a.id, DAY, "x".repeat(501), today)).rejects.toMatchObject({ status: 400 });
    await expect(addComment(a.id, FUTURE, "oi", today)).rejects.toMatchObject({ status: 404 });
    const first = await addComment(a.id, DAY, "  Primeiro comentário  ", today);
    expect(first).toMatchObject({ body: "Primeiro comentário", author: "Maria S.", mine: true });
    await new Promise((r) => setTimeout(r, 5));
    await addComment(b.id, DAY, "Segundo", today);
    const page = await listComments(a.id, DAY, { today });
    expect(page.total).toBe(2);
    expect(page.items.map((c) => c.body)).toEqual(["Segundo", "Primeiro comentário"]);
    expect(page.items.map((c) => c.mine)).toEqual([false, true]);
    expect((await getSocialState(a.id, DAY, today)).comments).toBe(2);
  });

  it("limita a frequência de envios por membro", async () => {
    const d = users[3];
    await db.rateLimitHit.deleteMany({ where: { key: `video-comment:${d.id}` } });
    for (let i = 0; i < 6; i++) await addComment(d.id, DAY, `rápido ${i}`, today);
    await expect(addComment(d.id, DAY, "um a mais", today)).rejects.toMatchObject({ status: 429 });
    await db.videoComment.deleteMany({ where: { userId: d.id } });
  });

  it("pagina com cursor por data", async () => {
    const a = users[0];
    const page1 = await listComments(a.id, DAY, { today, limit: 1 });
    expect(page1.items).toHaveLength(1);
    expect(page1.nextBefore).toBeTruthy();
    const page2 = await listComments(a.id, DAY, { today, limit: 1, before: page1.nextBefore! });
    expect(page2.items).toHaveLength(1);
    expect(page2.items[0].id).not.toBe(page1.items[0].id);
    expect(page2.nextBefore).toBeNull();
  });

  it("só o autor exclui o próprio comentário", async () => {
    const [a, b] = users;
    const c = await db.videoComment.findFirstOrThrow({ where: { userId: a.id } });
    await expect(deleteOwnComment(b.id, c.id)).rejects.toMatchObject({ status: 404 });
    await deleteOwnComment(a.id, c.id);
    expect(await db.videoComment.count({ where: { id: c.id } })).toBe(0);
  });
});

describe("denúncias e moderação", () => {
  it("oculta automaticamente ao atingir o limite de denúncias distintas", async () => {
    const [a, b, c, d] = users;
    await db.rateLimitHit.deleteMany({ where: { key: { startsWith: "video-comment:" } } });
    const comment = await addComment(a.id, DAY, "Comentário polêmico", today);
    await expect(reportComment(a.id, comment.id)).rejects.toMatchObject({ status: 400 });
    expect(await reportComment(b.id, comment.id)).toEqual({ reported: true, hidden: false });
    expect(await reportComment(b.id, comment.id)).toEqual({ reported: true, hidden: false });
    expect(await reportComment(c.id, comment.id)).toEqual({ reported: true, hidden: false });
    expect(REPORT_HIDE_THRESHOLD).toBe(3);
    expect(await reportComment(d.id, comment.id)).toEqual({ reported: true, hidden: true });
    const visible = await listComments(users[1].id, DAY, { today });
    expect(visible.items.find((x) => x.id === comment.id)).toBeUndefined();
    const queue = await listModeration("pending");
    expect(queue.find((x) => x.id === comment.id)).toMatchObject({ hidden: true, reports: 3, author: "Maria Souza" });
  });

  it("equipe restaura, oculta e exclui com auditoria", async () => {
    const actor = users[2];
    const comment = await db.videoComment.findFirstOrThrow({ where: { body: "Comentário polêmico" } });
    await moderateComment(actor.id, comment.id, "show");
    const restored = await db.videoComment.findUniqueOrThrow({ where: { id: comment.id } });
    expect(restored.hidden).toBe(false);
    expect(await db.videoCommentReport.count({ where: { commentId: comment.id } })).toBe(0);
    await moderateComment(actor.id, comment.id, "hide");
    expect((await db.videoComment.findUniqueOrThrow({ where: { id: comment.id } })).hiddenById).toBe(actor.id);
    await moderateComment(actor.id, comment.id, "delete");
    expect(await db.videoComment.count({ where: { id: comment.id } })).toBe(0);
    const logs = await db.auditLog.findMany({ where: { actorId: actor.id, entity: "VideoComment" }, orderBy: { createdAt: "asc" } });
    expect(logs.map((l) => l.action)).toEqual(["video.comment.show", "video.comment.hide", "video.comment.delete"]);
    await expect(moderateComment(actor.id, comment.id, "hide")).rejects.toMatchObject({ status: 404 });
  });
});

describe("bloquear pessoa", () => {
  it("esconde os comentários só de quem bloqueou e volta a mostrar ao desbloquear", async () => {
    const [a, b, c] = users;
    const comment = await addComment(b.id, DAY, "comentário de quem será bloqueado", today);
    const sees = async (viewer: string) => (await listComments(viewer, DAY, { today })).items.some((i) => i.id === comment.id);
    const before = (await getSocialState(a.id, DAY, today)).comments;

    await expect(blockCommentAuthor(b.id, comment.id)).rejects.toMatchObject({ code: "own_comment" });
    await blockCommentAuthor(a.id, comment.id);
    await blockCommentAuthor(a.id, comment.id);
    expect(await sees(a.id)).toBe(false);
    expect((await getSocialState(a.id, DAY, today)).comments).toBeLessThan(before);
    expect(await sees(c.id)).toBe(true);

    const blocks = await listBlocks(a.id);
    expect(blocks).toEqual([{ id: expect.any(String), name: publicName(b.name) }]);
    await removeBlock(c.id, blocks[0].id); // outra pessoa não desfaz o bloqueio
    expect(await sees(a.id)).toBe(false);
    await removeBlock(a.id, blocks[0].id);
    expect(await sees(a.id)).toBe(true);
  });
});
