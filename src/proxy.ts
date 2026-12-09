import { NextResponse, type NextRequest } from "next/server";

// Barreira leve: sem cookie de sessão, páginas privadas redirecionam para a entrada guardando o destino.
// A validação real da sessão (e das permissões) acontece no servidor, em layouts, páginas e APIs.
const PUBLIC = ["/boas-vindas", "/entrar", "/cadastro"];

export function proxy(req: NextRequest) {
  const { pathname, search } = req.nextUrl;
  if (PUBLIC.includes(pathname)) return NextResponse.next();
  if (req.cookies.has("acb_session")) return NextResponse.next();
  const url = req.nextUrl.clone();
  if (pathname === "/") {
    url.pathname = "/boas-vindas";
    url.search = "";
  } else {
    url.pathname = "/entrar";
    url.search = `?next=${encodeURIComponent(pathname + search)}`;
  }
  return NextResponse.redirect(url);
}

export const config = {
  matcher: ["/((?!api|_next/static|_next/image|assets|fonts|sw\\.js|favicon.ico).*)"],
};
