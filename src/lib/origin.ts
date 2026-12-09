import "server-only";
import { env } from "@/lib/env";
import { resolveHosts } from "@/lib/hosts";

/** URL pública canônica do app, usada em QR codes. Nunca deriva de cabeçalhos da requisição. */
export async function appOrigin(): Promise<string> {
  const { APP_URL } = env();
  if (!resolveHosts(APP_URL, undefined).appHost || !APP_URL) throw new Error("APP_URL inválida ou ausente");
  return new URL(APP_URL).origin;
}
