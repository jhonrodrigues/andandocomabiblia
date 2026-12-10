interface Chapter { bookId: number; chapter: number; read: boolean }

export function firstUnreadChapter<T extends Chapter>(chapters: T[]): T | null {
  return chapters.find((chapter) => !chapter.read) ?? null;
}

export function nextPlanChapter<T extends Chapter>(chapters: T[], bookId: number, chapter: number): T | null {
  const index = chapters.findIndex((item) => item.bookId === bookId && item.chapter === chapter);
  return index < 0 ? null : chapters[index + 1] ?? null;
}
