import "server-only";
import { headers } from "next/headers";
import { env } from "@/lib/env";

/** URL pública do app: APP_URL quando configurada; senão deriva do cabeçalho da requisição. */
export async function appOrigin(): Promise<string> {
  const configured = env().APP_URL?.replace(/\/+$/, "");
  if (configured) return configured;
  const h = await headers();
  const host = h.get("x-forwarded-host") ?? h.get("host") ?? "localhost:3010";
  const proto = h.get("x-forwarded-proto") ?? (host.startsWith("localhost") || host.startsWith("127.") ? "http" : "https");
  return `${proto}://${host}`;
}
