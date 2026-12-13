import "server-only";
import { env } from "@/lib/env";
import { BollsCompatibleProvider } from "./bolls-provider";
import { LOCAL_PREFIX, localProvider } from "./local-provider";
import { BibleProviderError, type BibleProvider, type ProviderStatus } from "./types";

export * from "./types";

const SUPPORTED = new Set(["bolls-compatible"]);

let override: BibleProvider | null | undefined;

/** Testes: injeta um provedor controlado (ou null para "não configurado"). */
export function setBibleProviderForTests(provider: BibleProvider | null | undefined) {
  override = provider;
}

export function getBibleProvider(sourceId?: string): BibleProvider {
  if (override) return override;
  if (override === null) throw new BibleProviderError("not_configured", "A integração com a API bíblica não está configurada.");
  if (sourceId?.startsWith(LOCAL_PREFIX)) return localProvider;
  const e = env();
  const providerId = e.BIBLE_API_PROVIDER?.trim();
  const baseUrl = e.BIBLE_API_BASE_URL?.trim();
  if (!providerId || !baseUrl) {
    throw new BibleProviderError("not_configured", "A integração com a API bíblica não está configurada.");
  }
  if (!SUPPORTED.has(providerId)) {
    throw new BibleProviderError("not_configured", `Provedor bíblico "${providerId}" ainda não possui adaptador.`);
  }
  return new BollsCompatibleProvider({
    id: providerId,
    baseUrl,
    token: e.BIBLE_API_TOKEN?.trim() || undefined,
    authHeader: e.BIBLE_API_AUTH_HEADER,
    authScheme: e.BIBLE_API_AUTH_SCHEME,
    timeoutMs: e.BIBLE_API_TIMEOUT_MS,
    simulated: e.BIBLE_API_SIMULATED,
  });
}

/** Estado da integração para o painel administrativo. Nunca devolve o token nem a URL completa. */
export function getBibleProviderStatus(): ProviderStatus {
  const e = env();
  const providerId = e.BIBLE_API_PROVIDER?.trim() || null;
  const baseUrl = e.BIBLE_API_BASE_URL?.trim() || null;
  let host: string | null = null;
  try {
    host = baseUrl ? new URL(baseUrl).host : null;
  } catch {
    host = null;
  }
  const configured = !!providerId && !!baseUrl && SUPPORTED.has(providerId);
  return {
    configured,
    provider: providerId,
    simulated: e.BIBLE_API_SIMULATED,
    baseUrlHost: host,
    authConfigured: !!e.BIBLE_API_TOKEN?.trim(),
    // Só vira true depois de rodar `npm run bible:smoke` contra o provedor real e registrar o resultado.
    contractValidated: false,
  };
}
