import { NextResponse, type NextRequest } from "next/server";
import { resolveHosts, resolveRequestSurface } from "@/lib/hosts";

const HOSTS = resolveHosts(process.env.APP_URL, process.env.ADMIN_URL);

function missingHost() {
  return new NextResponse("Misdirected Request", { status: 421, headers: { "Cache-Control": "no-store" } });
}

function hidden() {
  return new NextResponse(null, { status: 404, headers: { "Cache-Control": "no-store" } });
}

function adminTarget(req: NextRequest, pathname: string) {
  if (!HOSTS.adminEnabled || !process.env.ADMIN_URL) return null;
  const target = new URL(process.env.ADMIN_URL);
  target.pathname = pathname;
  target.search = req.nextUrl.search;
  target.hash = "";
  return target;
}

export function proxy(req: NextRequest) {
  const { pathname, search } = req.nextUrl;
  const surface = resolveRequestSurface(req.headers.get("host"), HOSTS);

  // Static assets contain no account data and are shared by both surfaces.
  if (pathname.startsWith("/_next/") || pathname.startsWith("/assets/") || pathname.startsWith("/fonts/") || pathname === "/sw.js" || pathname === "/favicon.ico" || pathname === "/manifest.webmanifest") {
    return NextResponse.next();
  }

  if (surface === "UNKNOWN") return missingHost();

  if (surface === "APP") {
    if (/^\/devocional\/compartilhado\/[^/]+$/.test(pathname) || pathname === "/.well-known/assetlinks.json") return NextResponse.next();
    // Never serve the portal's internal routes or admin API on the member host.
    if (pathname === "/portal-entrar" || pathname.startsWith("/api/admin")) return hidden();
    if (pathname === "/admin" || pathname.startsWith("/admin/")) {
      const cleanPath = pathname === "/admin" ? "/" : pathname.slice("/admin".length);
      const destination = adminTarget(req, cleanPath);
      return destination ? NextResponse.redirect(destination, 307) : hidden();
    }
    if (!pathname.startsWith("/api/") && !["/boas-vindas", "/entrar", "/inpeace", "/cadastro", "/esqueci-senha", "/privacidade", "/excluir-conta", "/suporte"].includes(pathname) && !req.cookies.has("acb_session")) {
      const login = new URL(pathname === "/" ? "/boas-vindas" : "/entrar", req.url);
      if (pathname !== "/") login.searchParams.set("next", `${pathname}${search}`);
      return NextResponse.redirect(login, 307);
    }
    return NextResponse.next();
  }

  // ADMIN host: only admin APIs are mounted here; member/private APIs are hidden.
  if (pathname.startsWith("/api/")) {
    return pathname.startsWith("/api/admin/") ? NextResponse.next() : hidden();
  }
  if (pathname === "/portal-entrar") return NextResponse.redirect(new URL("/entrar", req.url));
  if (pathname === "/entrar") return NextResponse.rewrite(new URL("/portal-entrar", req.url));
  if (["/cadastro", "/esqueci-senha", "/boas-vindas"].includes(pathname)) return NextResponse.redirect(new URL("/entrar", req.url));

  // Normalize old internal links to the portal's clean URLs.
  if (pathname === "/admin" || pathname.startsWith("/admin/")) {
    const cleanPath = pathname === "/admin" ? "/" : pathname.slice("/admin".length);
    const target = new URL(req.url);
    target.pathname = cleanPath;
    target.search = search;
    return NextResponse.redirect(target, 307);
  }

  if (!req.cookies.has("acb_admin_session")) {
    const next = `${pathname}${search}`;
    const login = new URL("/entrar", req.url);
    login.searchParams.set("next", next.startsWith("/") && !next.startsWith("//") ? next : "/");
    return NextResponse.redirect(login, 307);
  }

  // Clean portal URLs reuse existing App Router admin pages internally.
  const internalPath = pathname === "/" ? "/admin" : `/admin${pathname}`;
  return NextResponse.rewrite(new URL(`${internalPath}${search}`, req.url));
}

export const config = {
  // Upload bruto é validado na rota para evitar buffering/truncamento do corpo no Proxy.
  matcher: ["/((?!api/admin/video/upload$|api/admin/ebd/materials/upload$).*)"],
};
