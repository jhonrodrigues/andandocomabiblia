import "server-only";
import { headers } from "next/headers";
import { resolveHosts, resolveRequestSurface } from "@/lib/hosts";
import { env } from "@/lib/env";

/** Surface derived from the original Host header only; forwarded-host is untrusted. */
export async function requestSurface() {
  const h = await headers();
  const e = env();
  return resolveRequestSurface(h.get("host"), resolveHosts(e.APP_URL, e.ADMIN_URL));
}
