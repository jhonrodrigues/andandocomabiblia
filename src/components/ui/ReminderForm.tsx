"use client";

import { useEffect, useState, type FormEvent } from "react";
import { Icon } from "@/components/ui/Icon";
import { useToast } from "@/components/shell/Toast";
import { pushSupported, subscribeDevice } from "@/lib/push-client";

type Perm = "unsupported" | "default" | "granted" | "denied";

export function ReminderForm({ initial }: { initial: { enabled: boolean; time: string; devices: number; configured: boolean } }) {
  const toast = useToast();
  const [enabled, setEnabled] = useState(initial.enabled);
  const [time, setTime] = useState(initial.time);
  const [perm, setPerm] = useState<Perm>("default");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    // Lê a capacidade real do navegador depois da montagem (não existe no servidor).
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setPerm(!pushSupported() ? "unsupported" : (Notification.permission as Perm));
  }, []);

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
      // Sem suporte a push a preferência ainda é salva; a limpeza do aparelho nunca impede desligar.
      if (pushSupported()) {
        if (enabled) await subscribeDevice((p) => setPerm(p as Perm));
        else await unsubscribe().catch(() => {});
      }
      const res = await fetch("/api/push/preferences", { method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ enabled, time }) }).catch(() => null);
      if (!res?.ok) throw new Error("Não foi possível salvar a preferência.");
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
      <p className="subtle space">O lembrete não é enviado se você já concluiu a leitura do dia.</p>
      {error ? <p className="form-error" role="alert">{error}</p> : null}
      <button className="btn primary" type="submit" disabled={busy}>
        <Icon name="bell" />
        Salvar lembrete
      </button>
    </form>
  );
}
