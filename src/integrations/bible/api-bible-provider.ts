import { z } from "zod";
import { requestJson } from "./request";
import { BibleProviderError, type BibleProvider, type ProviderBook, type ProviderChapter } from "./types";

// Contrato: https://docs.api.bible/guides/chapters/ e /resources/content-output-formats/ (JSON).

/** Edições com este prefixo no `sourceId` vêm da API.Bible; o resto do `sourceId` é o bibleId. */
export const API_BIBLE_PREFIX = "api.bible:";
export const API_BIBLE_HOST = "rest.api.bible";

// Códigos USFM na ordem canônica (1–66), a mesma de `BOOKS`.
const USFM = (
  "GEN EXO LEV NUM DEU JOS JDG RUT 1SA 2SA 1KI 2KI 1CH 2CH EZR NEH EST JOB PSA PRO ECC SNG ISA JER LAM EZK DAN HOS JOL AMO OBA JON MIC NAM HAB ZEP HAG ZEC MAL " +
  "MAT MRK LUK JHN ACT ROM 1CO 2CO GAL EPH PHP COL 1TH 2TH 1TI 2TI TIT PHM HEB JAS 1PE 2PE 1JN 2JN 3JN JUD REV"
).split(" ");

interface Node {
  name?: string;
  text?: string;
  attrs?: { style?: string; number?: string; verseId?: string };
  items?: Node[];
}
const nodeSchema: z.ZodType<Node> = z.lazy(() =>
  z.object({
    name: z.string().optional(),
    text: z.string().optional(),
    attrs: z.object({ style: z.string().optional(), number: z.string().optional(), verseId: z.string().optional() }).optional(),
    items: z.array(nodeSchema).optional(),
  }),
);
const chapterSchema = z.object({
  data: z.object({ content: z.array(nodeSchema), copyright: z.string().nullish() }),
  meta: z.object({ fumsToken: z.string().nullish() }).nullish(),
});
const booksSchema = z.object({
  data: z.array(z.object({ id: z.string(), name: z.string(), chapters: z.array(z.object({ number: z.string() })) })),
});

// Títulos de seção, referências paralelas e títulos dos salmos: não são texto de versículo.
const HEADING = /^(?:mte?\d?|ms\d?|mr|s\d?|sr|r|d|sp|qa|cl|cp|cd)$/;

/** "GEN.1.3" ou "GEN.1.3-GEN.1.4" → 3. */
const verseFromId = (id: string) => parseInt(id.split("-")[0].split(".")[2] ?? "", 10);

// shortcut: versículos agrupados pela tradução ("3-4") ficam no primeiro número; mudar se o leitor passar a exibir intervalos.
function collectVerses(content: Node[]) {
  const verses = new Map<number, string>();
  let current = 0;
  const add = (text: string) => { if (current > 0) verses.set(current, (verses.get(current) ?? "") + text); };
  const walk = (node: Node) => {
    if (node.name === "verse") {
      current = parseInt(node.attrs?.number ?? "", 10) || 0;
      return;
    }
    if (node.name === "note" || (node.name === "para" && HEADING.test(node.attrs?.style ?? ""))) return;
    if (node.text !== undefined) {
      if (node.attrs?.verseId) current = verseFromId(node.attrs.verseId) || current;
      add(node.text);
    }
    if (node.name !== "char") add(node.items ? " " : ""); // linhas de poesia são parágrafos separados
    node.items?.forEach(walk);
  };
  content.forEach(walk);
  return [...verses].map(([verse, text]) => ({ verse, text }));
}

export class ApiBibleProvider implements BibleProvider {
  readonly id = "api.bible";
  readonly simulated = false;

  constructor(private readonly opts: { apiKey: string; timeoutMs: number; fetchImpl?: typeof fetch }) {}

  private async get<T>(sourceId: string, path: string, schema: z.ZodType<T>): Promise<T> {
    const bibleId = encodeURIComponent(sourceId.slice(API_BIBLE_PREFIX.length));
    const data = await requestJson({
      url: `https://${API_BIBLE_HOST}/v1/bibles/${bibleId}/${path}`,
      headers: { "api-key": this.opts.apiKey },
      timeoutMs: this.opts.timeoutMs,
      fetchImpl: this.opts.fetchImpl ?? fetch,
    });
    const parsed = schema.safeParse(data);
    if (!parsed.success) throw new BibleProviderError("invalid_response", "A fonte bíblica respondeu em formato inesperado.");
    return parsed.data;
  }

  async listBooks(sourceId: string): Promise<ProviderBook[]> {
    const { data } = await this.get(sourceId, "books?include-chapters=true", booksSchema);
    return data
      .filter((b) => USFM.includes(b.id))
      .map((b) => ({ providerBookId: USFM.indexOf(b.id) + 1, name: b.name, chapters: b.chapters.filter((c) => /^\d+$/.test(c.number)).length }));
  }

  async getChapter(sourceId: string, providerBookId: number, chapter: number): Promise<ProviderChapter> {
    const query = "content-type=json&include-notes=false&include-titles=false&include-chapter-numbers=false&include-verse-numbers=true";
    const { data, meta } = await this.get(sourceId, `chapters/${USFM[providerBookId - 1]}.${chapter}?${query}`, chapterSchema);
    return { verses: collectVerses(data.content), copyright: data.copyright?.trim() || null, fumsToken: meta?.fumsToken || null };
  }
}
