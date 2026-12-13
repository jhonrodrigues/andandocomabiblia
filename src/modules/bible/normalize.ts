// Normaliza o texto de um versículo recebido do provedor antes de renderizar.
// Remove marcação (tags HTML, números de Strong), decodifica entidades e colapsa espaços.

const ENTITIES: Record<string, string> = {
  "&amp;": "&", "&lt;": "<", "&gt;": ">", "&quot;": '"', "&#39;": "'", "&apos;": "'", "&nbsp;": " ",
};

export function normalizeVerseText(raw: string): string {
  return raw
    .replace(/<S>[^<]*<\/S>/gi, "") // números de Strong
    .replace(/<br\s*\/?>/gi, " ")
    .replace(/<[^>]+>/g, "")
    .replace(/&(?:amp|lt|gt|quot|apos|nbsp|#39);/g, (m) => ENTITIES[m] ?? m)
    .replace(/&#x([0-9a-f]+);/gi, (_, n) => String.fromCodePoint(parseInt(n, 16)))
    .replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(Number(n)))
    .replace(/\s+/g, " ")
    .replace(/ (?=[,;:!?]|\.(?!\.))/g, "") // sobra da coleta: "Senhor ."
    .trim();
}
