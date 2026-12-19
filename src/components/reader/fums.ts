// Registro de uso exigido pela API.Bible em sites: https://docs.api.bible/resources/fair-use/
// Sem `userId`: só o identificador aleatório que o próprio script cria no navegador.
export const FUMS_SCRIPT = "https://pkg.api.bible/fumsV3.min.js";

type FumsWindow = Window & { fums?: (...args: unknown[]) => void; fumsData?: unknown[][] };

export function trackChapterView(fumsToken: string) {
  const w = window as FumsWindow;
  if (w.fums) w.fums("trackView", fumsToken);
  else (w.fumsData ??= []).push(["trackView", fumsToken]); // o script esvazia a fila ao carregar
}
