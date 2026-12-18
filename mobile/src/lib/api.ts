import { useIsFocused } from "expo-router";
import { useCallback, useEffect, useRef, useState } from "react";
import { AppState } from "react-native";

export const API_URL = process.env.EXPO_PUBLIC_API_URL ?? "";

let token: string | null = null;
let onExpired = () => {};
// Última resposta de cada tela: voltar a ela mostra o conteúdo na hora enquanto atualiza.
const cache = new Map<string, unknown>();

export const setToken = (value: string | null) => { token = value; cache.clear(); };
export const setOnExpired = (fn: () => void) => { onExpired = fn; };
export const authHeaders = (): Record<string, string> => (token ? { Authorization: `Bearer ${token}` } : {});

export class ApiError extends Error {
  constructor(message: string, readonly fields: string[] = []) { super(message); }
}

/** Chama a API do site. Erros já chegam com mensagem pronta para mostrar ao membro. */
export async function api<T>(path: string, method = "GET", body?: unknown): Promise<T> {
  const sent = token;
  // O fetch não tem limite próprio: sem isto, uma conexão parada deixa a tela carregando para sempre.
  const abort = new AbortController();
  const timer = setTimeout(() => abort.abort(), 20_000);
  let res: Response;
  let data;
  try {
    res = await fetch(`${API_URL}${path}`, {
      method,
      credentials: "omit", // a identidade é só o Bearer
      headers: { "Content-Type": "application/json", "X-ACB-Client": "app", ...authHeaders() },
      body: body === undefined ? undefined : JSON.stringify(body),
      signal: abort.signal,
    });
    data = await res.json().catch((e) => { if (abort.signal.aborted) throw e; return null; });
  } catch {
    throw new ApiError("Sem conexão. Verifique a internet e tente novamente.");
  } finally {
    clearTimeout(timer);
  }
  if (!res.ok || !data) {
    if (res.status === 401 && sent && sent === token) onExpired();
    throw new ApiError(data?.error?.message ?? "Algo deu errado. Tente novamente.", Array.isArray(data?.error?.fields) ? data.error.fields : []);
  }
  return data as T;
}

/** Carrega ao focar a tela e ao voltar para o app (o dia pode ter virado). */
export function useApi<T>(path: string) {
  const [state, setState] = useState<{ path: string; data: T | null; error: string | null }>({ path, data: (cache.get(path) as T) ?? null, error: null });
  const latest = useRef(0);
  const focused = useIsFocused();

  const reload = useCallback(async () => {
    const id = ++latest.current;
    const session = token;
    try {
      const data = await api<T>(path);
      if (id !== latest.current || session !== token) return; // resposta antiga ou de outra conta
      cache.set(path, data);
      setState({ path, data, error: null });
    } catch (e) {
      if (id === latest.current) setState((s) => ({ path, data: s.path === path ? s.data : ((cache.get(path) as T) ?? null), error: (e as Error).message }));
    }
  }, [path]);

  // Sem cache, carrega mesmo fora de foco; perder o foco não descarta a resposta. Na abertura do app nativo
  // o foco pode oscilar, e depender dele deixava o Início carregando para sempre.
  useEffect(() => {
    if (focused || !cache.has(path)) void reload();
    if (!focused) return;
    const sub = AppState.addEventListener("change", (next) => { if (next === "active") void reload(); });
    return () => sub.remove();
  }, [focused, path, reload]);

  const current = state.path === path;
  return { data: current ? state.data : ((cache.get(path) as T) ?? null), error: current ? state.error : null, reload };
}

/** Estado de envio de um formulário ou botão: trava toques repetidos e guarda o erro. */
export function useAction() {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const running = useRef(false);
  const alive = useRef(true);
  useEffect(() => { alive.current = true; return () => { alive.current = false; }; }, []);

  async function run(action: () => Promise<void>) {
    if (running.current) return;
    running.current = true;
    setBusy(true);
    setError("");
    try {
      await action();
    } catch (e) {
      if (alive.current) setError((e as Error).message);
    } finally {
      running.current = false;
      if (alive.current) setBusy(false);
    }
  }
  return { busy, error, setError, run };
}
