// Inscrição do aparelho nas notificações (somente navegador).

export const pushSupported = () => "serviceWorker" in navigator && "PushManager" in window && "Notification" in window;

function b64ToUint8(b64: string) {
  const pad = "=".repeat((4 - (b64.length % 4)) % 4);
  const raw = atob((b64 + pad).replace(/-/g, "+").replace(/_/g, "/"));
  return Uint8Array.from(raw, (c) => c.charCodeAt(0));
}

/** Pede permissão e registra este aparelho. Chamar a partir de um toque: o iOS exige o gesto. */
export async function subscribeDevice(onPermission?: (p: NotificationPermission) => void) {
  const result = await Notification.requestPermission();
  onPermission?.(result);
  if (result !== "granted") throw new Error("Permissão de notificações não concedida. Ative nas configurações do navegador para receber lembretes.");
  const { publicKey } = await (await fetch("/api/push/public-key")).json();
  if (!publicKey) throw new Error("O envio de lembretes ainda não foi configurado no servidor.");
  const reg = await navigator.serviceWorker.register("/sw.js");
  await navigator.serviceWorker.ready;
  const sub = (await reg.pushManager.getSubscription()) ?? (await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: b64ToUint8(publicKey) }));
  const res = await fetch("/api/push/subscribe", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(sub.toJSON()) });
  if (!res.ok) throw new Error("Não foi possível registrar este aparelho. Tente novamente.");
}
