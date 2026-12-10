import "server-only";
import { NextResponse, type NextRequest } from "next/server";
import { ZodError } from "zod";
import { BibleProviderError } from "@/integrations/bible";
import { EditionUnavailableError, InvalidReferenceError } from "@/modules/bible/service";

export class HttpError extends Error {
  constructor(
    public readonly status: number,
    public readonly code: string,
    message: string,
  ) {
    super(message);
    this.name = "HttpError";
  }
}

export const unauthorized = () => new HttpError(401, "unauthorized", "Entre na sua conta para continuar.");
export const forbidden = () => new HttpError(403, "forbidden", "Você não tem permissão para esta ação.");
export const notFound = (what = "Registro") => new HttpError(404, "not_found", `${what} não encontrado.`);
export const badRequest = (message: string, code = "bad_request") => new HttpError(400, code, message);

export function json<T>(data: T, status = 200) {
  return NextResponse.json(data, { status, headers: { "Cache-Control": "no-store" } });
}

export function errorResponse(status: number, code: string, message: string, extra?: Record<string, string>) {
  return NextResponse.json({ error: { code, message } }, { status, headers: { "Cache-Control": "no-store", ...extra } });
}

/** Bloqueia requisições de mudança originadas de outro site (defesa adicional ao SameSite=Lax). */
export function assertSameOrigin(req: NextRequest) {
  if (["GET", "HEAD", "OPTIONS"].includes(req.method)) return;
  const origin = req.headers.get("origin");
  // Compare with original Host. X-Forwarded-Host is user-controlled unless the proxy
  // strips and recreates it, so it must not select the security origin here.
  const host = req.headers.get("host");
  if (origin) {
    let originHost = "";
    try {
      originHost = new URL(origin).host;
    } catch {
      /* origem inválida */
    }
    if (!host || originHost !== host) throw new HttpError(403, "bad_origin", "Origem da requisição não permitida.");
    return;
  }
  const site = req.headers.get("sec-fetch-site");
  if (site && site !== "same-origin" && site !== "none") {
    throw new HttpError(403, "bad_origin", "Origem da requisição não permitida.");
  }
}

type Handler<C> = (req: NextRequest, ctx: C) => Promise<Response>;

/** Envolve um Route Handler: valida origem e converte erros conhecidos em respostas padronizadas. */
export function route<C = unknown>(handler: Handler<C>): Handler<C> {
  return async (req, ctx) => {
    try {
      assertSameOrigin(req);
      return await handler(req, ctx);
    } catch (err) {
      if (err instanceof HttpError) return errorResponse(err.status, err.code, err.message);
      if (err instanceof ZodError) return errorResponse(400, "invalid_input", "Dados inválidos. Revise os campos e tente novamente.");
      if (err instanceof InvalidReferenceError) return errorResponse(400, "invalid_reference", err.message);
      if (err instanceof EditionUnavailableError) return errorResponse(409, "edition_unavailable", err.message);
      if (err instanceof BibleProviderError) {
        const status = err.code === "not_found" ? 404 : err.code === "rate_limited" ? 429 : 503;
        return errorResponse(status, `bible_${err.code}`, err.message);
      }
      console.error("[api] erro inesperado", err instanceof Error ? err.message : "desconhecido");
      return errorResponse(500, "internal", "Algo deu errado. Tente novamente.");
    }
  };
}

export async function readJson(req: NextRequest, maxBytes?: number): Promise<unknown> {
  try {
    if (maxBytes && req.body) {
      const reader = req.body.getReader();
      const chunks: Uint8Array[] = [];
      let size = 0;
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        size += value.byteLength;
        if (size > maxBytes) {
          await reader.cancel();
          throw new HttpError(413, "body_too_large", "Arquivo muito grande. Escolha uma imagem de até 2 MiB.");
        }
        chunks.push(value);
      }
      return JSON.parse(Buffer.concat(chunks).toString("utf8"));
    }
    return await req.json();
  } catch (err) {
    if (err instanceof HttpError) throw err;
    throw badRequest("Corpo da requisição inválido.", "invalid_json");
  }
}
