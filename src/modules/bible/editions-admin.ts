import "server-only";
import { z } from "zod";
import { db } from "@/lib/db";
import { HttpError, notFound } from "@/lib/http";
import { BibleProviderError, getBibleProvider } from "@/integrations/bible";
import { getSetting, setSetting } from "@/modules/settings";

const code = z.string().trim().toUpperCase().regex(/^[A-Z0-9]{2,12}$/, "Sigla de 2 a 12 letras ou números.");

export const createEditionSchema = z.object({
  code,
  name: z.string().trim().min(1).max(90),
  sourceId: z.string().trim().min(1).max(60),
  language: z.string().trim().min(2).max(10).default("pt-BR"),
  rightsStatus: z.enum(["PENDING", "CONFIRMED"]).default("PENDING"),
  sourceNote: z.string().trim().max(220).optional().nullable(),
});

export const updateEditionSchema = z.object({
  name: z.string().trim().min(1).max(90).optional(),
  sourceId: z.string().trim().min(1).max(60).optional(),
  rightsStatus: z.enum(["PENDING", "CONFIRMED"]).optional(),
  cacheAllowed: z.boolean().optional(),
  sourceNote: z.string().trim().max(220).nullable().optional(),
  isActive: z.boolean().optional(),
  isDefault: z.boolean().optional(),
});

export const listAllEditions = () => db.bibleEdition.findMany({ orderBy: [{ isDefault: "desc" }, { code: "asc" }] });

export async function createEdition(actorId: string, input: z.infer<typeof createEditionSchema>) {
  if (await db.bibleEdition.findUnique({ where: { code: input.code } })) {
    throw new HttpError(409, "code_taken", "Já existe uma edição com esta sigla.");
  }
  const e = await db.bibleEdition.create({ data: { ...input, sourceNote: input.sourceNote || null, isActive: false } });
  await db.auditLog.create({ data: { actorId, action: "edition.create", entity: "BibleEdition", entityId: e.id } });
  return e;
}

export async function updateEdition(actorId: string, codeParam: string, input: z.infer<typeof updateEditionSchema>) {
  const cur = await db.bibleEdition.findUnique({ where: { code: codeParam } });
  if (!cur) throw notFound("Edição");
  const next = { ...cur, ...input };
  // Autorização de uso: sem confirmação a edição não fica ativa nem usa cache.
  if (next.rightsStatus !== "CONFIRMED") {
    if (input.isActive === true && cur.rightsStatus !== "CONFIRMED") {
      throw new HttpError(409, "rights_pending", "Confirme a autorização de uso antes de ativar a edição.");
    }
    if (input.rightsStatus === "PENDING") {
      next.isActive = false;
      next.cacheAllowed = false;
    }
    if (input.cacheAllowed === true) throw new HttpError(409, "rights_pending", "Confirme a autorização de uso antes de liberar o cache.");
  }
  if (input.isDefault === true && !next.isActive) throw new HttpError(409, "default_inactive", "A edição padrão precisa estar ativa.");
  if (next.isActive === false && cur.isDefault) {
    throw new HttpError(409, "default_active", "Defina outra edição como padrão antes de desativar esta.");
  }
  await db.$transaction(async (tx) => {
    if (input.isDefault === true) await tx.bibleEdition.updateMany({ where: { isDefault: true }, data: { isDefault: false } });
    await tx.bibleEdition.update({
      where: { code: codeParam },
      data: {
        name: next.name, sourceId: next.sourceId, rightsStatus: next.rightsStatus, cacheAllowed: next.cacheAllowed,
        sourceNote: next.sourceNote, isActive: next.isActive, isDefault: input.isDefault === true ? true : cur.isDefault,
      },
    });
    await tx.auditLog.create({ data: { actorId, action: "edition.update", entity: "BibleEdition", entityId: cur.id, meta: input } });
  });
}

export interface ConnectionCheck {
  ok: boolean;
  at: string;
  edition: string;
  simulated: boolean;
  books?: number;
  verses?: number;
  ms?: number;
  error?: string;
  code?: string;
}

/** Testa o provedor configurado: lista livros e abre Gênesis 1 da edição padrão. Nunca devolve token nem URL. */
export async function testConnection(actorId: string): Promise<ConnectionCheck> {
  const edition = (await db.bibleEdition.findFirst({ where: { isDefault: true } })) ?? (await db.bibleEdition.findFirst());
  const base = { at: new Date().toISOString(), edition: edition?.code ?? "—" };
  let result: ConnectionCheck;
  try {
    if (!edition) throw new BibleProviderError("not_found", "Nenhuma edição cadastrada para testar.");
    const provider = getBibleProvider(edition.sourceId);
    const t0 = Date.now();
    const books = await provider.listBooks(edition.sourceId);
    const { verses } = await provider.getChapter(edition.sourceId, 1, 1);
    if (books.length !== 66 || verses.length === 0) {
      throw new BibleProviderError("invalid_response", `Resposta inesperada (${books.length} livros, ${verses.length} versículos em Gênesis 1).`);
    }
    result = { ...base, ok: true, simulated: provider.simulated, books: books.length, verses: verses.length, ms: Date.now() - t0 };
  } catch (e) {
    result = {
      ...base, ok: false, simulated: false,
      code: e instanceof BibleProviderError ? e.code : "error",
      error: e instanceof BibleProviderError ? e.message : "Falha inesperada ao testar a fonte bíblica.",
    };
  }
  await setSetting("bible_last_check", result);
  await db.auditLog.create({ data: { actorId, action: "bible.test_connection", entity: "Setting", entityId: "bible_last_check", meta: { ok: result.ok, code: result.code ?? null } } });
  return result;
}

export const lastConnectionCheck = () => getSetting<ConnectionCheck | null>("bible_last_check", null);
