// Instalação como app (somente navegador). Importado cedo para não perder o beforeinstallprompt.
import { useSyncExternalStore } from "react";

type InstallEvent = Event & { prompt(): Promise<unknown> };
export type Platform = "installed" | "ios" | "android" | "inapp" | "desktop";

let deferred: InstallEvent | null = null;
const listeners = new Set<() => void>();
const notify = () => listeners.forEach((l) => l());
const subscribe = (l: () => void) => {
  listeners.add(l);
  return () => void listeners.delete(l);
};

if (typeof window !== "undefined") {
  window.addEventListener("beforeinstallprompt", (e) => {
    e.preventDefault();
    deferred = e as InstallEvent;
    notify();
  });
}

export function platform(): Platform {
  if (window.matchMedia("(display-mode: standalone)").matches || (navigator as { standalone?: boolean }).standalone) return "installed";
  const ua = navigator.userAgent;
  // iPad se apresenta como Mac; o toque entrega.
  const ios = /iPhone|iPad|iPod/.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1);
  if (!ios && !/Android/.test(ua)) return "desktop";
  // Navegadores embutidos que se identificam (Instagram, Facebook, WebView do Android).
  if (/Instagram|FBAN|FBAV|; wv\)/.test(ua)) return "inapp";
  return ios ? "ios" : "android";
}

/** null no servidor e na primeira renderização. */
export const usePlatform = () => useSyncExternalStore(subscribe, platform, () => null);

/** true quando o navegador permite abrir a janela nativa de instalação. */
export const useCanInstall = () => useSyncExternalStore(subscribe, () => !!deferred, () => false);

/** Abre a janela nativa. O evento só pode ser usado uma vez. */
export async function install() {
  const event = deferred;
  deferred = null;
  await event?.prompt();
  notify();
}
