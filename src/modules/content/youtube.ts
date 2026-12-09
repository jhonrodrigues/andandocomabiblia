const HOSTS = new Set(["youtu.be", "www.youtube.com", "youtube.com", "m.youtube.com", "www.youtube-nocookie.com"]);

/** Extrai o ID de 11 caracteres de um link do YouTube (https apenas). Retorna "" se inválido. */
export function youtubeId(value: string | null | undefined): string {
  if (!value) return "";
  let url: URL;
  try {
    url = new URL(value.trim());
  } catch {
    return "";
  }
  if (url.protocol !== "https:" || url.username || url.password || !HOSTS.has(url.hostname)) return "";
  const [segment, id] = url.pathname.split("/").filter(Boolean);
  const candidate =
    url.hostname === "youtu.be" ? segment : segment === "watch" ? url.searchParams.get("v") : ["embed", "shorts", "live"].includes(segment ?? "") ? id : null;
  return /^[\w-]{11}$/.test(candidate ?? "") ? (candidate as string) : "";
}

/** Só aceita convites do WhatsApp em https://chat.whatsapp.com/<código>. */
export function whatsappInvite(value: string | null | undefined): string {
  if (!value) return "";
  try {
    const u = new URL(value.trim());
    if (u.protocol !== "https:" || u.hostname !== "chat.whatsapp.com" || u.username || u.password) return "";
    return /^\/[a-zA-Z0-9_-]+\/?$/.test(u.pathname) ? u.origin + u.pathname : "";
  } catch {
    return "";
  }
}
