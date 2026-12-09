"use client";

import { useEffect, useState, type FormEvent } from "react";
import { Icon } from "@/components/ui/Icon";
import { useToast } from "@/components/shell/Toast";

type Perm = "unsupported" | "default" | "granted" | "denied";

function b64ToUint8(b64: string) {
  const pad = "=".repeat((4 - (b64.length % 4)) % 4);
  const raw = atob((b64 + pad).replace(/-/g, "+").replace(/_/g, "/"));
  return Uint8Array.from(raw, (c) => c.charCodeAt(0));
}

export function ReminderForm({ initial }: { initial: { enabled: boolean; time: string; devices: number; configured: boolean } }) {
  const toast = useToast();
  const [enabled, setEnabled] = useState(initial.enabled);
  const [time, setTime] = useState(initial.time);
  const [perm, setPerm] = useState<Perm>("default");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    // Lê a capacidade real do navegador depois da montagem (não existe no servidor).
    const ok = "serviceWorker" in navigator && "PushManager" in window && "Notification" in window;
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setPerm(!ok ? "unsupported" : (Notification.permission as Perm));
  }, []);

  async function subscribe() {
    const keyRes = await fetch("/api/push/public-key");
    const { publicKey } = await keyRes.json();
    if (!publicKey) throw new Error("O envio de lembretes ainda não foi configurado no servidor.");
    const result = await Notification.requestPermission();
    setPerm(result as Perm);
    if (result !== "granted") throw new Error("Permissão de notificações não concedida. Ative nas configurações do navegador para receber lembretes.");
    const reg = await navigator.serviceWorker.register("/sw.js");
    await navigator.serviceWorker.ready;
    const sub = (await reg.pushManager.getSubscription()) ?? (await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: b64ToUint8(publicKey) }));
    const res = await fetch("/api/push/subscribe", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(sub.toJSON()) });
    if (!res.ok) throw new Error("Não foi possível registrar este aparelho. Tente novamente.");
  }

  async function unsubscribe() {
    const reg = await navigator.serviceWorker.getRegistration("/sw.js");
    const sub = await reg?.pushManager.getSubscription();
    if (sub) {
      await fetch("/api/push/subscribe", { method: "DELETE", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ endpoint: sub.endpoint }) });
      await sub.unsubscribe();
    }
  }

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError("");
    try {
      if (enabled) await subscribe();
      else if (perm !== "unsupported") await unsubscribe();
      const res = await fetch("/api/push/preferences", { method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ enabled, time }) });
      if (!res.ok) throw new Error("Não foi possível salvar a preferência.");
      toast("Preferência salva.");
    } catch (err) {
      setError((err as Error).message);
      if (enabled) setEnabled(false);
    } finally {
      setBusy(false);
    }
  }

  const blocked = perm === "unsupported" ? "Este navegador não oferece notificações push. A preferência de horário pode ser salva, mas o aviso não chegará aqui." : perm === "denied" ? "As notificações estão bloqueadas neste navegador. Libere nas configurações do site para receber lembretes." : null;

  return (
    <form id="reminder-form" className="panel form" onSubmit={onSubmit}>
      <label className="radio-row">
        <input type="checkbox" name="active" checked={enabled} onChange={(e) => setEnabled(e.target.checked)} />
        Receber lembrete de leitura
      </label>
      <label className="field">
        Horário local (Brasília)
        <input type="time" name="time" required value={time} onChange={(e) => setTime(e.target.value)} />
      </label>
      {blocked ? <p className="status" role="note">{blocked}</p> : null}
      {!initial.configured ? <p className="status" role="note">O servidor ainda não tem as chaves de notificação configuradas; o aviso só começa a chegar depois disso.</p> : null}
      <p className="subtle space">Aparelhos com lembrete ativo: {initial.devices}. O lembrete não é enviado se você já concluiu a leitura do dia.</p>
      {error ? <p className="form-error" role="alert">{error}</p> : null}
      <button className="btn primary" type="submit" disabled={busy}>
        <Icon name="bell" />
        Salvar lembrete
      </button>
    </form>
  );
}
