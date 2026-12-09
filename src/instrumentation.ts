// Agendador opcional dos lembretes (PUSH_SCHEDULER=true). Use com UMA réplica; com várias, prefira o agendador
// externo chamando POST /api/cron/push. A reserva por pessoa/dia já impede lembretes duplicados.
export async function register() {
  if (process.env.NEXT_RUNTIME !== "nodejs" || process.env.PUSH_SCHEDULER !== "true") return;
  const { sendDueReminders } = await import("@/modules/push/service");
  const tick = () => sendDueReminders().catch(() => console.error("[push] falha ao processar lembretes"));
  setInterval(tick, 60_000).unref?.();
}
