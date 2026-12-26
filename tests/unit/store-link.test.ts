import { expect, test } from "vitest";
import { storeLink } from "@/lib/store-link";

const ANDROID = "Mozilla/5.0 (Linux; Android 15; Pixel 7) Chrome/140.0 Mobile";
const IPHONE = "Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X)";

test("Android tenta abrir o app e usa a Play Store como alternativa", () => {
  const link = storeLink("android", ANDROID);
  expect(link).toMatch(/^intent:\/\/#Intent;scheme=andandocomabiblia;package=com\.lagoinhaalphaville\.andandocomabiblia;/);
  expect(link).toContain(encodeURIComponent("https://play.google.com/store/apps/details?id=com.lagoinhaalphaville.andandocomabiblia"));
});

test("navegador embutido no Android recebe o link comum da Play Store", () => {
  expect(storeLink("inapp", `${ANDROID} Instagram`)).toMatch(/^https:\/\/play\.google\.com\//);
});

test("iPhone só recebe a App Store depois da publicação", () => {
  for (const platform of ["ios", "inapp"] as const) {
    expect(storeLink(platform, IPHONE, false)).toBeNull();
    expect(storeLink(platform, IPHONE, true)).toMatch(/^https:\/\/apps\.apple\.com\//);
  }
});

test("webapp instalado no celular também recebe o app nativo", () => {
  expect(storeLink("installed", ANDROID)).toMatch(/^intent:/);
  expect(storeLink("installed", IPHONE, true)).toMatch(/^https:\/\/apps\.apple\.com\//);
});

test("computador e servidor não recebem link", () => {
  for (const platform of ["desktop", "installed", null] as const) expect(storeLink(platform, "Macintosh", true)).toBeNull();
});
