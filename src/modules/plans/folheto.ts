import { BOOKS, isValidChapter, type ChapterRef } from "@/modules/bible/canon";

// Abreviações da tabela do folheto, na ordem canônica (mesma ordem de BOOKS).
// Comparação exata, com acento: no folheto "Jó" é Jó e "Jo" é João.
const ABBR = [
  "Gn", "Êx", "Lv", "Nm", "Dt", "Js", "Jz", "Rt", "1Sm", "2Sm", "1Rs", "2Rs", "1Cr", "2Cr", "Ed", "Ne", "Et", "Jó",
  "Sl", "Pv", "Ec", "Ct", "Is", "Jr", "Lm", "Ez", "Dn", "Os", "Jl", "Am", "Ob", "Jn", "Mq", "Na", "Hc", "Sf", "Ag",
  "Zc", "Ml", "Mt", "Mc", "Lc", "Jo", "At", "Rm", "1Co", "2Co", "Gl", "Ef", "Fp", "Cl", "1Ts", "2Ts", "1Tm", "2Tm",
  "Tt", "Fm", "Hb", "Tg", "1Pe", "2Pe", "1Jo", "2Jo", "3Jo", "Jd", "Ap",
] as const;
const bookByAbbr = new Map<string, number>(ABBR.map((a, i) => [a, BOOKS[i].id]));
export const folhetoAbbr = (bookId: number) => ABBR[bookId - 1];

export interface FolhetoDay {
  date: string;
  refs: ChapterRef[];
}

/** "Gn 18-19 · Mt 6; Sl 4" → capítulos na ordem do folheto. Lança erro em qualquer item desconhecido. */
export function parseFolhetoDay(text: string): ChapterRef[] {
  return text.split(/\s*[·;]\s*/).flatMap((item) => {
    const m = item.match(/^(\S+) (\d{1,3})(?:-(\d{1,3}))?$/);
    const bookId = m ? bookByAbbr.get(m[1]) : undefined;
    if (!m || !bookId) throw new Error(`Item do folheto não reconhecido: "${item}"`);
    const start = Number(m[2]);
    const end = m[3] ? Number(m[3]) : start;
    const refs: ChapterRef[] = [];
    for (let c = start; c <= end; c++) {
      if (!isValidChapter(bookId, c)) throw new Error(`Capítulo inexistente no folheto: "${item}"`);
      refs.push({ bookId, chapter: c });
    }
    if (!refs.length) throw new Error(`Intervalo inválido no folheto: "${item}"`);
    return refs;
  });
}

/** Linhas "AAAA-MM-DD Gn 1-2 · Mt 1" → dias. */
export function parseFolheto(calendar: string): FolhetoDay[] {
  return calendar
    .trim()
    .split("\n")
    .map((line) => {
      const m = line.match(/^(\d{4}-\d{2}-\d{2}) (.+)$/);
      if (!m) throw new Error(`Linha do folheto inválida: "${line}"`);
      return { date: m[1], refs: parseFolhetoDay(m[2]) };
    });
}
