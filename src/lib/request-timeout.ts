import "server-only";
import { subscribe } from "node:diagnostics_channel";
import type { Server } from "node:http";

/** O Node corta em 5 min qualquer requisição ainda em envio, e `next start` não expõe essa opção. */
export function extendRequestTimeout() {
  subscribe("http.server.request.start", (message) => {
    (message as { server: Server }).server.requestTimeout = 30 * 60_000;
  });
}
