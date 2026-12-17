export const API_URL = process.env.EXPO_PUBLIC_API_URL ?? "";

let token: string | null = null;
let onExpired = () => {};

export const setToken = (value: string | null) => { token = value; };
export const setOnExpired = (fn: () => void) => { onExpired = fn; };

/** Chama a API do site. Erros já chegam com mensagem pronta para mostrar ao membro. */
export async function api<T>(path: string, init?: { method: string; body?: unknown }): Promise<T> {
  const sent = token;
  let res: Response;
  try {
    res = await fetch(`${API_URL}${path}`, {
      method: init?.method ?? "GET",
      credentials: "omit", // a identidade é só o Bearer
      headers: {
        "Content-Type": "application/json",
        "X-ACB-Client": "app",
        ...(sent ? { Authorization: `Bearer ${sent}` } : {}),
      },
      body: init?.body === undefined ? undefined : JSON.stringify(init.body),
    });
  } catch {
    throw new Error("Sem conexão. Verifique a internet e tente novamente.");
  }
  const data = await res.json().catch(() => null);
  if (!res.ok || !data) {
    if (res.status === 401 && sent && sent === token) onExpired();
    throw new Error(data?.error?.message ?? "Algo deu errado. Tente novamente.");
  }
  return data as T;
}
