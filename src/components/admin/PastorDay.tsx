"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { useToast } from "@/components/shell/Toast";
import { longDate } from "@/lib/dates";
import { DAY_STATUS_LABEL } from "@/modules/content/labels";
import type { PastorDayView } from "@/modules/content/pastors";

function useDayCall(date: string) {
  const router = useRouter();
  const toast = useToast();
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  async function call(path: "" | "/status", body: unknown, done: string) {
    setBusy(true);
    setError("");
    const res = await fetch(`/api/admin/pastor-days/${date}${path}`, { method: path ? "POST" : "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) }).catch(() => null);
    const data = await res?.json().catch(() => null);
    setBusy(false);
    if (!res?.ok) return setError(data?.error?.message ?? "Não foi possível concluir. Tente novamente.");
    toast(done);
    router.refresh();
  }
  return { call, error, busy };
}

/** Equipe: escala da data selecionada, aprovação e fila de dias enviados. */
export function PastorDayAdmin({ date, day, pastors, queue }: { date: string; day: PastorDayView | null; pastors: { id: string; name: string }[]; queue: PastorDayView[] }) {
  const { call, error, busy } = useDayCall(date);
  const [pastorId, setPastorId] = useState(day?.pastorId ?? "");
  const [note, setNote] = useState("");
  const draft = !day || day.status === "DRAFT";
  // Quem perdeu o perfil continua visível na data que já tinha.
  const options = day && !pastors.some((p) => p.id === day.pastorId) ? [...pastors, { id: day.pastorId, name: day.pastor }] : pastors;

  function assign(e: FormEvent) {
    e.preventDefault();
    void call("", { pastorId: pastorId || null }, pastorId ? "Pastor definido." : "Pastor removido da data.");
  }

  return (
    <>
      {queue.length ? (
        <section className="panel space" aria-labelledby="pastores-fila">
          <h2 className="heading" id="pastores-fila">Aguardando aprovação</h2>
          <ul className="admin-list">
            {queue.map((d) => (
              <li key={d.date}>
                <div><b>{longDate(d.date)}</b><small>{d.pastor}</small></div>
                <Link className="btn secondary" href={`/conteudo?data=${d.date}#pastor-do-dia`} aria-label={`Revisar ${longDate(d.date)}, ${d.pastor}`}>Revisar</Link>
              </li>
            ))}
          </ul>
        </section>
      ) : null}
      <section className="panel admin-form space" id="pastor-do-dia" aria-labelledby="pastor-titulo">
        <div className="admin-meta">
          <h2 className="heading" id="pastor-titulo">Pastor do dia</h2>
          {day ? <span className="badge">{DAY_STATUS_LABEL[day.status]}</span> : null}
        </div>
        {draft ? (
          options.length ? (
            <form onSubmit={assign}>
              <label className="field">
                Responsável em {longDate(date)}
                <select value={pastorId} onChange={(e) => setPastorId(e.target.value)}>
                  <option value="">Equipe de conteúdo</option>
                  {options.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
                </select>
              </label>
              {day?.reviewNote ? <p className="subtle space">Ajustes pedidos: {day.reviewNote}</p> : null}
              <div className="actions">
                <button type="submit" className="btn secondary" disabled={busy || pastorId === (day?.pastorId ?? "")}>Salvar responsável</button>
              </div>
            </form>
          ) : <p className="subtle">Para convidar pastores, dê o perfil Pastor em Acessos.</p>
        ) : (
          <>
            <p>{day.pastor}</p>
            {day.status === "IN_REVIEW" ? (
              <>
                <p className="subtle space">Revise os itens abaixo. Ao aprovar, os rascunhos do pastor são publicados à 0h desta data, ou agora se ela já chegou.</p>
                <div className="actions">
                  <button type="button" className="btn primary" disabled={busy || !day.submittedAt} onClick={() => call("/status", { action: "approve", submittedAt: day.submittedAt }, "Conteúdo aprovado.")}>Aprovar</button>
                </div>
              </>
            ) : null}
            <form onSubmit={(e) => { e.preventDefault(); void call("/status", { action: "return", note }, "Devolvido ao pastor."); }}>
              <label className="field">
                O que precisa ser ajustado
                <textarea value={note} onChange={(e) => setNote(e.target.value)} required maxLength={500} />
              </label>
              {day.status === "APPROVED" ? <p className="subtle space">Devolver cancela o que ainda não saiu. O que já foi publicado continua no ar.</p> : null}
              <div className="actions"><button type="submit" className="btn secondary" disabled={busy}>Devolver para ajustes</button></div>
            </form>
          </>
        )}
        <p className="status error" role="alert" hidden={!error}>{error}</p>
      </section>
    </>
  );
}

/** Pastor: situação do dia, envio e retirada. */
export function PastorDayStatus({ day }: { day: PastorDayView }) {
  const { call, error, busy } = useDayCall(day.date);
  return (
    <section className="panel space" aria-label="Situação do dia">
      <span className="badge">{DAY_STATUS_LABEL[day.status]}</span>
      {day.status === "DRAFT" ? (
        <>
          {day.reviewNote ? <p className="quote space"><strong>Ajustes pedidos:</strong> {day.reviewNote}</p> : null}
          <p className="subtle space">Salve o rascunho de cada item e envie quando terminar. Só o que estiver salvo é enviado.</p>
          <div className="actions"><button type="button" className="btn primary" disabled={busy} onClick={() => call("/status", { action: "submit" }, "Enviado para aprovação.")}>Enviar para aprovação</button></div>
        </>
      ) : day.status === "IN_REVIEW" ? (
        <>
          <p className="subtle space">A equipe vai revisar. Para corrigir algo, retire da aprovação.</p>
          <div className="actions"><button type="button" className="btn secondary" disabled={busy} onClick={() => call("/status", { action: "withdraw" }, "Retirado da aprovação.")}>Retirar da aprovação</button></div>
        </>
      ) : <p className="subtle space">Aprovado pela equipe. Aparece para os membros na data marcada.</p>}
      <p className="status error" role="alert" hidden={!error}>{error}</p>
    </section>
  );
}
