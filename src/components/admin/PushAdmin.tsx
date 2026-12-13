"use client";

import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { useToast } from "@/components/shell/Toast";
import { CAMPAIGN_TZ } from "@/lib/dates";

type Item = { id: string; title: string; body: string; scheduledAt: Date; sentAt: Date | null; sent: number; failed: number };

const PAGES = [
  ["/", "Início"],
  ["/devocional", "Devocional"],
  ["/plano", "Plano de leitura"],
  ["/video", "Vídeo"],
  ["/comunidade", "Comunidade"],
  ["/ebd", "EBD"],
];

const when = (d: Date) => new Intl.DateTimeFormat("pt-BR", { timeZone: CAMPAIGN_TZ, dateStyle: "short", timeStyle: "short" }).format(d);

export function PushAdmin({ devices, pending, history, configured }: { devices: number; pending: Item[]; history: Item[]; configured: boolean }) {
  const router = useRouter();
  const toast = useToast();
  const [later, setLater] = useState(false);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function send(url: string, init: RequestInit) {
    setBusy(true);
    setError("");
    const res = await fetch(url, init).catch(() => null);
    const data = await res?.json().catch(() => null);
    setBusy(false);
    if (!res?.ok) {
      setError(data?.error?.message ?? "Não foi possível concluir. Confira a lista antes de tentar de novo.");
      router.refresh();
      return null;
    }
    router.refresh();
    return data;
  }

  async function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = e.currentTarget;
    const d = Object.fromEntries(new FormData(form));
    if (!later && !window.confirm(`Enviar agora para ${devices} aparelho(s)? Não dá para desfazer.`)) return;
    const data = await send("/api/admin/push", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(d) });
    if (!data) return;
    form.reset();
    setLater(false);
    toast(later ? "Aviso agendado." : `Enviado: ${data.sent}. Falhas: ${data.failed}.`);
  }

  async function cancel(item: Item) {
    if (!window.confirm(`Cancelar o aviso "${item.title}"?`)) return;
    if (await send(`/api/admin/push/${item.id}`, { method: "DELETE" })) toast("Agendamento cancelado.");
  }

  return (
    <>
      <form className="panel admin-form" onSubmit={onSubmit}>
        <h2 className="heading">Novo aviso</h2>
        {!configured ? <p className="status" role="note">O servidor ainda não tem as chaves de notificação configuradas.</p> : null}
        <p className="subtle">Aparelhos com notificações ativas: {devices}.</p>
        <label className="field">
          Título
          <input name="title" required maxLength={60} />
        </label>
        <label className="field">
          Mensagem
          <textarea name="body" required maxLength={180} />
        </label>
        <label className="field">
          Ao tocar, abrir
          <select name="url">
            {PAGES.map(([href, label]) => (
              <option key={href} value={href}>{label}</option>
            ))}
          </select>
        </label>
        <label className="radio-row">
          <input type="checkbox" checked={later} onChange={(e) => setLater(e.target.checked)} />
          Programar para depois
        </label>
        {later ? (
          <label className="field">
            Data e hora (Brasília)
            <input type="datetime-local" name="scheduledAt" required />
          </label>
        ) : null}
        {error ? <p className="form-error" role="alert">{error}</p> : null}
        <div className="actions">
          <button className="btn primary" type="submit" disabled={busy || !configured}>
            {later ? "Agendar" : "Enviar agora"}
          </button>
        </div>
      </form>

      <section className="panel admin-form space">
        <h2 className="heading">Programados</h2>
        {pending.length === 0 ? <p className="subtle">Nenhum aviso programado.</p> : null}
        {pending.map((item) => (
          <div key={item.id} className="space">
            <strong>{item.title}</strong>
            <p>{item.body}</p>
            <p className="subtle">{when(item.scheduledAt)}</p>
            <button className="btn" type="button" disabled={busy} onClick={() => void cancel(item)}>Cancelar</button>
          </div>
        ))}
      </section>

      <section className="panel admin-form space">
        <h2 className="heading">Últimos enviados</h2>
        {history.length === 0 ? <p className="subtle">Nada enviado ainda.</p> : null}
        {history.map((item) => (
          <div key={item.id} className="space">
            <strong>{item.title}</strong>
            <p>{item.body}</p>
            <p className="subtle">{when(item.sentAt!)} · enviados: {item.sent} · falhas: {item.failed}</p>
          </div>
        ))}
      </section>
    </>
  );
}
