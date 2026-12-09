/** [1,2,3,5] → "1-3,5" */
export function formatVerseRanges(verses: number[]): string {
  const sorted = [...new Set(verses)].sort((a, b) => a - b);
  const parts: string[] = [];
  for (let i = 0; i < sorted.length; ) {
    let j = i;
    while (j + 1 < sorted.length && sorted[j + 1] === sorted[j] + 1) j++;
    parts.push(j > i ? `${sorted[i]}-${sorted[j]}` : String(sorted[i]));
    i = j + 1;
  }
  return parts.join(",");
}

export const HIGHLIGHT_LABELS: Record<string, string> = {
  amber: "Âmbar",
  moss: "Verde",
  sky: "Azul",
  rose: "Rosa",
  violet: "Roxo",
};
