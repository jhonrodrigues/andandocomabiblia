import * as SecureStore from "expo-secure-store";
import { createContext, use, useEffect, useState, type ReactNode } from "react";
import { api, setOnExpired, setToken } from "./api";
import { setDeviceReminders, unregisterPush } from "./reminders";

const KEY = "acb_session";
type Status = "loading" | "out" | "in";

const SessionContext = createContext<{ status: Status; signIn(email: string, password: string): Promise<void>; signOut(): Promise<void>; deleteAccount(): Promise<void> } | null>(null);

export function useSession() {
  const value = use(SessionContext);
  if (!value) throw new Error("useSession fora de SessionProvider");
  return value;
}

export function SessionProvider({ children }: { children: ReactNode }) {
  const [status, setStatus] = useState<Status>("loading");

  useEffect(() => {
    const clear = () => {
      setToken(null);
      setStatus("out");
      void SecureStore.deleteItemAsync(KEY).catch(() => undefined);
    };
    setOnExpired(clear);
    SecureStore.getItemAsync(KEY).then((saved) => {
      setToken(saved);
      setStatus(saved ? "in" : "out");
    }, clear); // cofre ilegível (ex.: backup restaurado em outro aparelho): entra de novo
  }, []);

  async function signIn(email: string, password: string) {
    const { token } = await api<{ token: string }>("/api/auth/inpeace", "POST", { email, password });
    await SecureStore.setItemAsync(KEY, token);
    setToken(token);
    setStatus("in");
  }

  async function signOut() {
    // Só sai depois de o servidor revogar o token; sem rede, o erro aparece e a pessoa tenta de novo.
    await unregisterPush(); // antes do logout: depois dele o servidor recusa o pedido
    await api("/api/auth/logout", "POST");
    await forget();
  }

  async function deleteAccount() {
    await unregisterPush();
    await api("/api/me", "DELETE", { confirm: "EXCLUIR" });
    await forget();
  }

  async function forget() {
    await SecureStore.deleteItemAsync(KEY);
    await setDeviceReminders(false).catch(() => undefined);
    setToken(null);
    setStatus("out");
  }

  return <SessionContext value={{ status, signIn, signOut, deleteAccount }}>{children}</SessionContext>;
}
