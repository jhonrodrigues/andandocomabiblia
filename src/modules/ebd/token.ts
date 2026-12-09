/** Extrai o token de presença de um link (…/ebd/presenca/<token>) ou de um código colado. */
export function extractCheckinToken(input: string): string | null {
  const text = input.trim();
  if (!text) return null;
  const fromPath = text.match(/\/ebd\/presenca\/([A-Za-z0-9_-]{16,64})(?:[/?#]|$)/);
  if (fromPath) return fromPath[1];
  return /^[A-Za-z0-9_-]{16,64}$/.test(text) ? text : null;
}
