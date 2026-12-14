import "server-only";
import path from "node:path";
import { randomUUID } from "node:crypto";
import { createReadStream } from "node:fs";
import { open, rm, stat } from "node:fs/promises";
import { Readable } from "node:stream";
import { z } from "zod";
import type { Role } from "@prisma/client";
import { db } from "@/lib/db";
import { HttpError, forbidden, notFound } from "@/lib/http";
import { receiveToFile, storageRoot } from "@/modules/video/storage";
import { isVisible, lessonAccess } from "./lessons";

type Actor = { id: string; roles: Role[] };

export const MAX_MATERIAL_BYTES = 25 * 1024 * 1024;
export const MAX_MATERIALS = 10;

const OOXML = "application/vnd.openxmlformats-officedocument";
const TYPES: Record<string, { mime: string; magic: number[] }> = {
  pdf: { mime: "application/pdf", magic: [0x25, 0x50, 0x44, 0x46] }, // %PDF
  png: { mime: "image/png", magic: [0x89, 0x50, 0x4e, 0x47] },
  jpg: { mime: "image/jpeg", magic: [0xff, 0xd8, 0xff] },
  jpeg: { mime: "image/jpeg", magic: [0xff, 0xd8, 0xff] },
  pptx: { mime: `${OOXML}.presentationml.presentation`, magic: [0x50, 0x4b, 0x03, 0x04] }, // ZIP
  docx: { mime: `${OOXML}.wordprocessingml.document`, magic: [0x50, 0x4b, 0x03, 0x04] },
};
export const ACCEPTED_EXTENSIONS = Object.keys(TYPES).map((e) => `.${e}`).join(",");

const typeOf = (fileName: string) => TYPES[fileName.toLowerCase().split(".").pop() ?? ""];

/** Tipo do arquivo pela extensão, confirmado pelos primeiros bytes. Null se não bater ou não for aceito. */
export function sniffMime(head: Uint8Array, fileName: string): string | null {
  const type = typeOf(fileName);
  if (!type || head.length < type.magic.length) return null;
  return type.magic.every((b, i) => head[i] === b) ? type.mime : null;
}

/** Imagens e PDF abrem no navegador; documentos Office são baixados. */
export const inlineMime = (mime: string) => mime === "application/pdf" || mime.startsWith("image/");

function filePath(id: string) {
  if (!z.string().uuid().safeParse(id).success) throw new Error("Invalid material id");
  return path.join(storageRoot(), "ebd", id);
}

export async function removeFiles(ids: string[]) {
  await Promise.all(ids.map((id) => rm(filePath(id), { force: true })));
}

async function editableLesson(actor: Actor, lessonId: string) {
  const lesson = await db.ebdLesson.findUnique({ where: { id: lessonId }, include: { _count: { select: { materials: true } } } });
  if (!lesson) throw notFound("Aula");
  const access = await lessonAccess(actor, lesson);
  if (!access.canEdit) throw access.isTeacher || access.canSchedule ? new HttpError(409, "lesson_locked", "A aula não está em edição.") : notFound("Aula");
  if (lesson._count.materials >= MAX_MATERIALS) throw new HttpError(409, "too_many_materials", `Cada aula aceita até ${MAX_MATERIALS} materiais.`);
  return lesson;
}

const labelField = z.string().trim().min(1).max(120);
export const linkSchema = z.object({ label: labelField, url: z.string().trim().max(500).url().refine((u) => u.startsWith("https://"), "Use um link https.") });
export const uploadQuerySchema = z.object({ lesson: z.string().uuid(), name: z.string().trim().min(1).max(160) });

export async function addLink(actor: Actor, lessonId: string, input: z.infer<typeof linkSchema>) {
  const lesson = await editableLesson(actor, lessonId);
  const m = await db.ebdLessonMaterial.create({ data: { lessonId, kind: "LINK", label: input.label, url: input.url, position: lesson._count.materials } });
  await db.auditLog.create({ data: { actorId: actor.id, action: "ebd.material.link", entity: "EbdLessonMaterial", entityId: m.id, meta: { lessonId } } });
  return m;
}

export async function uploadMaterial(actor: Actor, lessonId: string, fileName: string, stream: ReadableStream<Uint8Array> | null, declared: string | null) {
  await editableLesson(actor, lessonId);
  if (!stream) throw new HttpError(400, "material_empty", "Selecione um arquivo.");
  if (!typeOf(fileName)) {
    throw new HttpError(415, "material_type", "Envie PDF, PowerPoint (.pptx), Word (.docx), PNG ou JPEG.");
  }
  const id = randomUUID();
  const target = filePath(id);
  const tooLarge = new HttpError(413, "material_too_large", "O arquivo deve ter no máximo 25 MB.");
  const bytes = await receiveToFile(stream, declared, `${target}.uploading`, target, { maxBytes: MAX_MATERIAL_BYTES, tooLarge, empty: new HttpError(400, "material_empty", "O arquivo está vazio.") });
  try {
    const head = new Uint8Array(8);
    const fh = await open(/*turbopackIgnore: true*/ target, "r");
    await fh.read(head, 0, 8, 0).finally(() => fh.close());
    const mime = sniffMime(head, fileName);
    if (!mime) throw new HttpError(415, "material_type", "O conteúdo do arquivo não corresponde ao tipo informado.");
    // O envio pode levar minutos: confere de novo se a aula segue em edição e com vaga antes de gravar.
    const lesson = await editableLesson(actor, lessonId);
    const m = await db.ebdLessonMaterial.create({
      data: { id, lessonId, kind: "FILE", label: fileName.replace(/\.[^.]+$/, "").slice(0, 120) || "Material", fileName, mime, bytes, position: lesson._count.materials },
    });
    await db.auditLog.create({ data: { actorId: actor.id, action: "ebd.material.upload", entity: "EbdLessonMaterial", entityId: id, meta: { lessonId, bytes } } });
    return m;
  } catch (error) {
    await rm(target, { force: true });
    throw error;
  }
}

export async function removeMaterial(actor: Actor, id: string) {
  const m = await db.ebdLessonMaterial.findUnique({ where: { id }, include: { lesson: true } });
  if (!m) throw notFound("Material");
  const access = await lessonAccess(actor, m.lesson);
  if (!access.canEdit) throw access.isTeacher ? new HttpError(409, "lesson_locked", "A aula não está em edição.") : forbidden();
  await db.$transaction([
    db.ebdLessonMaterial.delete({ where: { id } }),
    db.auditLog.create({ data: { actorId: actor.id, action: "ebd.material.remove", entity: "EbdLessonMaterial", entityId: id, meta: { lessonId: m.lessonId } } }),
  ]);
  if (m.kind === "FILE") await removeFiles([id]);
}

/** Move o material uma posição para cima ou para baixo, renumerando a lista da aula. */
export async function moveMaterial(actor: Actor, id: string, direction: "up" | "down") {
  const m = await db.ebdLessonMaterial.findUnique({ where: { id }, include: { lesson: true } });
  if (!m) throw notFound("Material");
  const access = await lessonAccess(actor, m.lesson);
  if (!access.canEdit) throw access.isTeacher ? new HttpError(409, "lesson_locked", "A aula não está em edição.") : forbidden();
  const list = await db.ebdLessonMaterial.findMany({ where: { lessonId: m.lessonId }, orderBy: [{ position: "asc" }, { createdAt: "asc" }], select: { id: true } });
  const from = list.findIndex((x) => x.id === id);
  const to = direction === "up" ? from - 1 : from + 1;
  if (to < 0 || to >= list.length) return;
  [list[from], list[to]] = [list[to], list[from]];
  await db.$transaction(list.map((x, position) => db.ebdLessonMaterial.update({ where: { id: x.id }, data: { position } })));
}

/**
 * Resolve um material para quem pediu. Membro (`actor` null no portal = superfície do app): só de aula publicada.
 * Portal: professor da aula, equipe do horário ou quem monta a escala. Sem permissão devolve 404.
 */
export async function openMaterial(id: string, portalActor: Actor | null) {
  const m = await db.ebdLessonMaterial.findUnique({ where: { id }, include: { lesson: true } });
  if (!m) throw notFound("Material");
  if (portalActor) {
    const access = await lessonAccess(portalActor, m.lesson);
    if (!access.isTeacher && !access.canReview && !access.canSchedule) throw notFound("Material");
  } else if (!isVisible(m.lesson)) throw notFound("Material");
  return m;
}

/** Resposta HTTP do material: redireciona links, transmite arquivos com cabeçalhos seguros. */
export async function materialResponse(m: { id: string; kind: "FILE" | "LINK"; url: string | null; fileName: string | null; mime: string | null; bytes: number | null }) {
  if (m.kind === "LINK") return Response.redirect(m.url!, 302);
  const mime = m.mime ?? "application/octet-stream";
  const name = encodeURIComponent(m.fileName ?? "material");
  await stat(/*turbopackIgnore: true*/ filePath(m.id)).catch(() => {
    throw notFound("Arquivo");
  });
  const body = Readable.toWeb(createReadStream(/*turbopackIgnore: true*/ filePath(m.id))) as ReadableStream<Uint8Array>;
  return new Response(body, {
    headers: {
      "Content-Type": mime,
      ...(m.bytes ? { "Content-Length": String(m.bytes) } : {}),
      "Content-Disposition": `${inlineMime(mime) ? "inline" : "attachment"}; filename*=UTF-8''${name}`,
      "X-Content-Type-Options": "nosniff",
      "Cache-Control": "private, no-store",
    },
  });
}
