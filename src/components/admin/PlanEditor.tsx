"use client";

import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { useToast } from "@/components/shell/Toast";

interface Plan {
  id: string;
  title: string;
  status: string;
  startDate: string;
  durationDays: number;
  hasDraft: boolean;
}
interface Day {
  date: string;
  label: string;
  lines: string[];
}

async function call(url: string, method: string, body?: unknown) {
  const res = await fetch(url, {
    method,
    headers: { "Content-Type": "application/json" },
    body: body === undefined ? undefined : JSON.stringify(body),
  }).catch(() => null);
  const data = await res?.json().catch(() => null);
  if (!res?.ok) throw new Error(data?.error?.message ?? "Não foi possível concluir. Tente novamente.");
  return data;
}

export function PlanEditor({
  plans,
  plan,
  days,
  initialDate,
}: {
  plans: Plan[];
  plan: Plan;
  days: Day[];
  initialDate: string;
}) {
  const router = useRouter();
  const toast = useToast();
  const [date, setDate] = useState(initialDate);
  const [lines, setLines] = useState(days.find((d) => d.date === initialDate)?.lines.join("\n") ?? "");
  const [title, setTitle] = useState(plan.title);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [newTitle, setNewTitle] = useState("");
  const [creating, setCreating] = useState(false);
  const end = new Date(`${plan.startDate}T00:00:00Z`);
  end.setUTCDate(end.getUTCDate() + plan.durationDays - 1);
  const maxDate = end.toISOString().slice(0, 10);

  const pick = (d: string) => {
    setDate(d);
    setLines(days.find((x) => x.date === d)?.lines.join("\n") ?? "");
    setError("");
  };

  async function run(task: () => Promise<string>) {
    setBusy(true);
    setError("");
    try {
      const message = await task();
      toast(message);
      router.refresh();
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }

  const parsedLines = () => [...new Set(lines.split(/\n/).map((l) => l.trim()).filter(Boolean))];

  const saveDay = () => call(`/api/admin/plans/${plan.id}/days`, "PUT", { date, lines: parsedLines(), title });

  function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const intent = ((e.nativeEvent as SubmitEvent).submitter as HTMLButtonElement | null)?.value;
    if (intent === "publish") {
      void run(async () => {
        if (parsedLines().length) await saveDay();
        const r = await call(`/api/admin/plans/${plan.id}/publish`, "POST");
        return `Plano publicado (revisão ${r.revision}). Os membros já veem os dias publicados.`;
      });
    } else {
      if (!parsedLines().length) {
        setError("Informe ao menos um capítulo para salvar o rascunho.");
        return;
      }
      void run(async () => {
        await saveDay();
        return "Rascunho salvo.";
      });
    }
  }

  return (
    <>
      <section className="panel admin-form">
        <div className="admin-meta">
          <div>
            <h2 className="heading">Calendário do plano</h2>
            <span className="badge">{plan.status}</span>
          </div>
          <button type="button" className="btn secondary" onClick={() => setCreating((v) => !v)} aria-expanded={creating}>
            Novo plano
          </button>
        </div>

        {creating ? (
          <form
            className="panel"
            style={{ marginBottom: 12 }}
            onSubmit={(e) => {
              e.preventDefault();
              void run(async () => {
                const r = await call("/api/admin/plans", "POST", { title: newTitle, startDate: plan.startDate });
                router.push(`/admin/planos?plano=${r.plan.id}`);
                setCreating(false);
                setNewTitle("");
                return "Plano criado em rascunho.";
              });
            }}
          >
            <label className="field">
              Nome do novo plano
              <input value={newTitle} onChange={(e) => setNewTitle(e.target.value)} required maxLength={90} />
            </label>
            <div className="actions">
              <button className="btn primary" type="submit" disabled={busy}>
                Criar plano
              </button>
            </div>
          </form>
        ) : null}

        <label className="field">
          Plano
          <select id="admin-plan-select" value={plan.id} onChange={(e) => router.push(`/admin/planos?plano=${e.target.value}`)}>
            {plans.map((p) => (
              <option key={p.id} value={p.id}>
                {p.title} · {p.status}
              </option>
            ))}
          </select>
        </label>

        <form id="plan-admin-form" onSubmit={onSubmit}>
          <label className="field">
            Nome do plano
            <input name="title" value={title} onChange={(e) => setTitle(e.target.value)} required maxLength={90} />
          </label>
          <label className="field">
            Data da leitura
            <input
              id="admin-plan-date"
              name="date"
              type="date"
              required
              min={plan.startDate}
              max={maxDate}
              value={date}
              onChange={(e) => pick(e.target.value)}
            />
          </label>
          <label className="field">
            Capítulos · um por linha
            <textarea name="chapters" value={lines} onChange={(e) => setLines(e.target.value)} maxLength={1200} />
          </label>
          <p className="subtle">Exemplo de item: Gênesis 5. Digite um capítulo por linha para que a marcação seja individual.</p>
          <p className="subtle space" id="plan-error" role="alert">
            {error}
          </p>
          <div className="actions">
            <button className="btn secondary" type="submit" name="intent" value="draft" disabled={busy}>
              Salvar rascunho
            </button>
            <button className="btn primary" type="submit" name="intent" value="publish" disabled={busy}>
              Publicar plano
            </button>
          </div>
        </form>
      </section>

      <section className="panel space">
        <div className="admin-meta">
          <h2 className="heading">{plan.hasDraft ? "Dias do rascunho" : "Dias publicados"}</h2>
          <button
            type="button"
            className="btn secondary"
            disabled={busy}
            onClick={() =>
              run(async () => {
                const r = await call(`/api/admin/plans/${plan.id}/import-first-week`, "POST");
                return `Primeira semana gerada no rascunho (${r.days} dias). Revise e publique.`;
              })
            }
          >
            Gerar primeira semana
          </button>
        </div>
        {days.length ? (
          <ul className="admin-list">
            {days.map((d) => (
              <li key={d.date}>
                <span>
                  <button type="button" className="plan-day-btn" onClick={() => pick(d.date)}>
                    <b>{d.label}</b>
                  </button>
                  <small>{d.lines.join(" · ")}</small>
                </span>
                <span className="badge">{d.lines.length} cap.</span>
              </li>
            ))}
          </ul>
        ) : (
          <p className="empty">Nenhum dia cadastrado. Gere a primeira semana ou preencha uma data acima.</p>
        )}
      </section>
    </>
  );
}
