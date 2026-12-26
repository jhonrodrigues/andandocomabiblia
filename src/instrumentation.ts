// Agendador opcional dos lembretes (PUSH_SCHEDULER=true). Use com UMA réplica; com várias, prefira o agendador
// externo chamando POST /api/cron/push. A reserva por pessoa/dia já impede lembretes duplicados.
export async function register() {
  if (process.env.NEXT_RUNTIME !== "nodejs") return;
  const { extendRequestTimeout } = await import("@/lib/request-timeout");
  extendRequestTimeout();
  if (process.env.PUSH_SCHEDULER === "true") {
    const { sendDueReminders } = await import("@/modules/push/service");
    const { sendDueBroadcasts } = await import("@/modules/push/broadcast");
    const tick = () => {
      sendDueReminders().catch(() => console.error("[push] falha ao processar lembretes"));
      sendDueBroadcasts().catch(() => console.error("[push] falha ao processar avisos agendados"));
    };
    setInterval(tick, 60_000).unref?.();
  }
  if (process.env.VIDEO_WORKER_ENABLED !== "false") {
    const { processVideoQueue } = await import("@/modules/video/worker");
    const tick = () => processVideoQueue().catch(() => console.error("[video] falha ao verificar fila"));
    setTimeout(tick, 3_000).unref?.();
    setInterval(tick, 5_000).unref?.();
  }
}
