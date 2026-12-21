export const MAX_VIDEO_BYTES = 600 * 1024 * 1024;
export const MAX_VIDEO_SECONDS = 5 * 60;

export function parseLocalVideoRef(value: string): string | null {
  const match = /^local:([0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12})$/i.exec(value);
  return match?.[1] ?? null;
}

export function parseByteRange(header: string | null, size: number): { start: number; end: number; partial: boolean } | null {
  if (!Number.isSafeInteger(size) || size <= 0) return null;
  if (!header) return { start: 0, end: size - 1, partial: false };
  const match = /^bytes=(\d*)-(\d*)$/.exec(header);
  if (!match || (!match[1] && !match[2])) return null;
  const suffix = !match[1];
  const start = suffix ? Math.max(0, size - Number(match[2])) : Number(match[1]);
  const end = suffix || !match[2] ? size - 1 : Math.min(Number(match[2]), size - 1);
  if (!Number.isSafeInteger(start) || !Number.isSafeInteger(end) || start < 0 || start >= size || end < start || (suffix && Number(match[2]) === 0)) return null;
  return { start, end, partial: true };
}
