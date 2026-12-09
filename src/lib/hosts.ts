// Host resolution intentionally trusts configured URLs and request Host only.
// Never use a client-supplied X-Forwarded-Host to decide which surface is served.
export interface SurfaceHosts {
  appHost: string | null;
  adminHost: string | null;
  adminEnabled: boolean;
}

function configuredHost(value: string | undefined): string | null {
  if (!value?.trim()) return null;
  try {
    const url = new URL(value);
    if (url.username || url.password || url.pathname !== "/" || url.search || url.hash) return null;
    const local = url.hostname === "localhost" || url.hostname.endsWith(".localhost") || url.hostname === "127.0.0.1" || url.hostname === "[::1]";
    if (url.protocol !== "https:" && !(url.protocol === "http:" && local)) return null;
    return url.host.toLowerCase();
  } catch {
    return null;
  }
}

/** Normalize APP_URL and ADMIN_URL; portal is disabled unless both are valid and distinct. */
export function resolveHosts(appUrl: string | undefined, adminUrl: string | undefined): SurfaceHosts {
  const appHost = configuredHost(appUrl);
  const candidateAdmin = configuredHost(adminUrl);
  const adminHost = appHost && candidateAdmin && appHost !== candidateAdmin ? candidateAdmin : null;
  return { appHost, adminHost, adminEnabled: !!appHost && !!adminHost };
}

export type Surface = "APP" | "ADMIN" | "UNKNOWN";

/** Exact Host match, with optional port, against configured canonical URLs. */
export function resolveRequestSurface(hostHeader: string | null, hosts: SurfaceHosts): Surface {
  if (!hostHeader) return "UNKNOWN";
  const host = hostHeader.split(",", 1)[0].trim().toLowerCase();
  if (hosts.adminEnabled && host === hosts.adminHost) return "ADMIN";
  if (hosts.appHost && host === hosts.appHost) return "APP";
  return "UNKNOWN";
}
