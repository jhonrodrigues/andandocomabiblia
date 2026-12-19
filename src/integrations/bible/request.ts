import { BibleProviderError } from "./types";

export interface JsonRequest {
  url: string;
  headers: Record<string, string>;
  timeoutMs: number;
  fetchImpl: typeof fetch;
}

/** Busca JSON na fonte bíblica e traduz falhas em erros seguros, sem URL nem credencial. */
export async function requestJson({ url, headers, timeoutMs, fetchImpl }: JsonRequest): Promise<unknown> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  let res: Response;
  try {
    // redirect: "error" impede que a chave siga para outro servidor.
    res = await fetchImpl(url, { headers: { Accept: "application/json", ...headers }, signal: controller.signal, cache: "no-store", redirect: "error" });
  } catch (err) {
    if ((err as Error)?.name === "AbortError") {
      throw new BibleProviderError("timeout", "A fonte bíblica demorou para responder.");
    }
    throw new BibleProviderError("unavailable", "Não foi possível falar com a fonte bíblica.");
  } finally {
    clearTimeout(timer);
  }
  if (res.status === 401 || res.status === 403) {
    throw new BibleProviderError("unauthorized", "A fonte bíblica recusou as credenciais configuradas.", res.status);
  }
  if (res.status === 404) throw new BibleProviderError("not_found", "Texto não encontrado na fonte bíblica.", 404);
  if (res.status === 429) throw new BibleProviderError("rate_limited", "A fonte bíblica está limitando as consultas.", 429);
  if (!res.ok) throw new BibleProviderError("unavailable", "A fonte bíblica está indisponível no momento.", res.status);
  try {
    return await res.json();
  } catch {
    throw new BibleProviderError("invalid_response", "A fonte bíblica devolveu uma resposta inválida.");
  }
}
