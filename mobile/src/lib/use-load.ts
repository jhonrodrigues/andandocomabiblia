import { useFocusEffect } from "expo-router";
import { useCallback, useRef, useState } from "react";
import { AppState } from "react-native";

/** Carrega ao focar a tela e ao voltar para o app (o dia pode ter virado). `load` deve vir de useCallback ou do módulo. */
export function useLoad<T>(load: () => Promise<T>) {
  const [data, setData] = useState<T | null>(null);
  const [error, setError] = useState<string | null>(null);
  const latest = useRef(0);

  const reload = useCallback(async () => {
    const id = ++latest.current;
    setError(null);
    try {
      const value = await load();
      if (id === latest.current) setData(value);
    } catch (e) {
      if (id === latest.current) setError((e as Error).message);
    }
  }, [load]);

  useFocusEffect(
    useCallback(() => {
      void reload();
      const sub = AppState.addEventListener("change", (state) => { if (state === "active") void reload(); });
      return () => { latest.current++; sub.remove(); };
    }, [reload]),
  );

  return { data, error, reload };
}
