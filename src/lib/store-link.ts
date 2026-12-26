import type { Platform } from "@/lib/install";

const ANDROID_PACKAGE = "com.lagoinhaalphaville.andandocomabiblia";
const PLAY_STORE = `https://play.google.com/store/apps/details?id=${ANDROID_PACKAGE}`;
const APP_STORE = "https://apps.apple.com/br/app/id6849324006";
// Troque para true quando o app estiver publicado na App Store.
const APP_STORE_LIVE = false;

/** Endereço que abre o app nativo ou a loja; null quando não há app para este aparelho. */
export function storeLink(platform: Platform | null, userAgent: string, appStoreLive = APP_STORE_LIVE) {
  if (!platform || platform === "desktop") return null;
  const android = /Android/.test(userAgent);
  // Navegadores embutidos costumam bloquear intent://, então recebem o link comum da loja.
  if (android && platform === "inapp") return PLAY_STORE;
  if (android)
    return `intent://#Intent;scheme=andandocomabiblia;package=${ANDROID_PACKAGE};S.browser_fallback_url=${encodeURIComponent(PLAY_STORE)};end`;
  // "installed" também pode ser o webapp instalado no computador.
  return appStoreLive && (platform !== "installed" || /iPhone|iPad|iPod/.test(userAgent)) ? APP_STORE : null;
}
