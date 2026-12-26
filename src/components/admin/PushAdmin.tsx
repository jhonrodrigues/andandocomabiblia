"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState, type FormEvent } from "react";
import { useToast } from "@/components/shell/Toast";
import { CAMPAIGN_TZ } from "@/lib/dates";

type Item = { id: string; title: string; body: string; scheduledAt: Date; sentAt: Date | null; sent: number; failed: number; platform: Platform | null; userIds: string[] };
type Platform = "ANDROID" | "IOS";
type Devices = Record<"all" | Platform, number>;
type Person = { id: string; name: string; email: string; devices: Devices };

const PLATFORMS: Record<Platform, string> = { ANDROID: "Android", IOS: "iPhone" };

const PAGES = [
  ["/", "Início"],
  ["/devocional", "Devocional"],
  ["/plano", "Plano de leitura"],
  ["/video", "Vídeo"],
  ["/comunidade", "Comunidade"],
  ["/ebd", "EBD"],
];

const when = (d: Date) => new Intl.DateTimeFormat("pt-BR", { timeZone: CAMPAIGN_TZ, dateStyle: "short", timeStyle: "short" }).format(d);

const audienceLabel = (item: Item) =>
  `${item.platform ? `Só ${PLATFORMS[item.platform]}` : "Todos os aparelhos"} · ${item.userIds.length ? `${item.userIds.length} pessoa(s)` : "todas as pessoas"}`;

export function PushAdmin({ devices, pending, history, configured }: { devices: Devices; pending: Item[]; history: Item[]; configured: boolean }) {
  const router = useRouter();
  const toast = useToast();
  const [later, setLater] = useState(false);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [platform, setPlatform] = useState<Platform | "">("");
  const [specific, setSpecific] = useState(false);
  const [people, setPeople] = useState<Person[]>([]);
  const [query, setQuery] = useState("");
  const [found, setFound] = useState<{ q: string; people: Person[] | null } | null>(null);
  const q = query.trim();
  const key = platform || "all";
  const total = specific ? people.reduce((sum, p) => sum + p.devices[key], 0) : devices[key];

  useEffect(() => {
    if (q.length < 2) return;
    const controller = new AbortController();
    const timer = setTimeout(() => {
      fetch(`/api/admin/push/recipients?q=${encodeURIComponent(q)}`, { signal: controller.signal })
        .then((r) => (r.ok ? r.json() : null))
        .then((data) => setFound({ q, people: data?.people ?? null }))
        .catch(() => { if (!controller.signal.aborted) setFound({ q, people: null }); });
    }, 300);
    return () => { clearTimeout(timer); controller.abort(); };
  }, [q]);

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
    if (specific && !people.length) return setError("Escolha ao menos uma pessoa.");
    const d = {
      ...Object.fromEntries(new FormData(form)),
      ...(platform && { platform }),
      ...(specific && { userIds: people.map((p) => p.id) }),
    };
    if (!later && !window.confirm(`Enviar agora para ${total} aparelho(s)? Não dá para desfazer.`)) return;
    const data = await send("/api/admin/push", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(d) });
    if (!data) return;
    form.reset();
    setLater(false);
    setPlatform("");
    setSpecific(false);
    setPeople([]);
    setQuery("");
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
        <label className="field">
          Aparelhos
          <select value={platform} onChange={(e) => setPlatform(e.target.value as Platform | "")}>
            <option value="">Todos</option>
            <option value="ANDROID">Só Android</option>
            <option value="IOS">Só iPhone</option>
          </select>
        </label>
        <label className="radio-row space">
          <input type="checkbox" checked={specific} onChange={(e) => setSpecific(e.target.checked)} />
          Escolher pessoas específicas
        </label>
        {specific ? (
          <>
            {people.length ? (
              <div className="actions" role="group" aria-label="Pessoas escolhidas">
                {people.map((p) => (
                  <button key={p.id} className="chip" type="button" aria-label={`Remover ${p.name}`} onClick={() => setPeople(people.filter((x) => x.id !== p.id))}>{p.name} ×</button>
                ))}
              </div>
            ) : null}
            <label className="field">
              Buscar pelo nome
              <input type="search" value={query} maxLength={60} autoComplete="off" onChange={(e) => setQuery(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter") e.preventDefault(); }} />
            </label>
            <p className="subtle">Só aparece quem está com as notificações ligadas.</p>
            <div role="status">
              {q.length >= 2 && found?.q === q ? (
                !found.people ? <p>Não foi possível buscar. Tente de novo.</p>
                  : found.people.length === 0 ? <p>Ninguém encontrado com notificações ligadas.</p>
                  : (
                    <div className="actions">
                      {found.people.filter((p) => !people.some((x) => x.id === p.id)).map((p) => (
                        <button key={p.id} className="chip" type="button" onClick={() => { setPeople([...people, p]); setQuery(""); }}>{p.name} ({p.email})</button>
                      ))}
                    </div>
                  )
              ) : null}
            </div>
          </>
        ) : null}
        <p className="subtle space">Vai para {total} aparelho(s) com notificações ativas.</p>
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
            <p className="subtle">{when(item.scheduledAt)} · {audienceLabel(item)}</p>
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
            <p className="subtle">{when(item.sentAt!)} · {audienceLabel(item)} · enviados: {item.sent} · falhas: {item.failed}</p>
          </div>
        ))}
      </section>
    </>
  );
}
