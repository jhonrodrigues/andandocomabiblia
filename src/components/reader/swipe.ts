interface Point { x: number; y: number }

/** Evita interpretar rolagem vertical ou toques curtos como troca de capítulo. */
export function chapterSwipe(start: Point, end: Point): "previous" | "next" | null {
  const dx = end.x - start.x;
  const dy = end.y - start.y;
  if (Math.abs(dx) < 70 || Math.abs(dx) < Math.abs(dy) * 1.5) return null;
  return dx < 0 ? "next" : "previous";
}
