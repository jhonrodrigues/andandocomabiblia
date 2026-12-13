"use client";

import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { useToast } from "@/components/shell/Toast";
import { BOOKS, formatChapterRef, getBookById, type ChapterRef } from "@/modules/bible/canon";

interface Plan {
  id: string;
  title: string;
  status: string;
  startDate: string;
  durationDays: number;
  hasDraft: boolean;
  isCurrent: boolean;
}
interface Day {
  date: string;
  label: string;
  refs: ChapterRef[];
}

const MAX_PER_DAY = 12;
const key = (r: ChapterRef) => `${r.bookId}:${r.chapter}`;
const shortDate = (d: string) => `${d.slice(8)}/${d.slice(5, 7)}`;

/**
 * "+ próximo": para cada livro lido nos últimos 3 dias com leitura antes de `date` (ou já escolhido no dia),
 * o capítulo seguinte ao último lido; no fim do livro, o capítulo 1 do próximo. Descarta o que já está no plano.
 */
export function nextSuggestions(days: Day[], date: string, current: ChapterRef[], used: Set<string>): ChapterRef[] {
  const recent = days.filter((d) => d.date < date && d.refs.length).slice(-3);
  const last = new Map<number, number>();
  for (const r of [...recent.flatMap((d) => d.refs), ...current]) last.set(r.bookId, r.chapter);
  const out: ChapterRef[] = [];
  for (const [bookId, chapter] of last) {
    const book = getBookById(bookId)!;
    const next = chapter < book.chapters ? { bookId, chapter: chapter + 1 } : bookId < 66 ? { bookId: bookId + 1, chapter: 1 } : null;
    if (next && !used.has(key(next)) && !out.some((o) => key(o) === key(next))) out.push(next);
  }
  return out;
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
  const [refs, setRefs] = useState<ChapterRef[]>(days.find((d) => d.date === initialDate)?.refs ?? []);
  const [bookId, setBookId] = useState(refs.at(-1)?.bookId ?? 1);
  const [title, setTitle] = useState(plan.title);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [newTitle, setNewTitle] = useState("");
  const [creating, setCreating] = useState(false);
  const end = new Date(`${plan.startDate}T00:00:00Z`);
  end.setUTCDate(end.getUTCDate() + plan.durationDays - 1);
  const maxDate = end.toISOString().slice(0, 10);

  const pick = (d: string) => {
    const dayRefs = days.find((x) => x.date === d)?.refs ?? [];
    setDate(d);
    setRefs(dayRefs);
    if (dayRefs.length) setBookId(dayRefs[dayRefs.length - 1].bookId);
    setError("");
  };

  // Capítulo → data de outro dia do plano em que ele já aparece.
  const usedElsewhere = new Map(days.filter((d) => d.date !== date).flatMap((d) => d.refs.map((r) => [key(r), d.date] as const)));
  const chosen = new Set(refs.map(key));
  const suggestions = nextSuggestions(days, date, refs, new Set([...usedElsewhere.keys(), ...chosen]));
  const full = refs.length >= MAX_PER_DAY;
  const add = (r: ChapterRef) => {
    if (!full && !chosen.has(key(r))) setRefs([...refs, r]);
    setError("");
  };
  const remove = (r: ChapterRef) => setRefs(refs.filter((x) => key(x) !== key(r)));
  const book = getBookById(bookId)!;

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

  const saveDay = () =>
    call(`/api/admin/plans/${plan.id}/days`, "PUT", { date, lines: refs.map((r) => formatChapterRef(r.bookId, r.chapter)), title });

  function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const intent = ((e.nativeEvent as SubmitEvent).submitter as HTMLButtonElement | null)?.value;
    if (intent === "publish") {
      void run(async () => {
        if (refs.length) await saveDay();
        const r = await call(`/api/admin/plans/${plan.id}/publish`, "POST");
        return `Plano publicado (revisão ${r.revision}). Os membros já veem os dias publicados.`;
      });
    } else {
      if (!refs.length) {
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
                router.push(`/planos?plano=${r.plan.id}`);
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
          <select id="admin-plan-select" value={plan.id} onChange={(e) => router.push(`/planos?plano=${e.target.value}`)}>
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
          <fieldset className="field plan-picker">
            <legend>
              Capítulos do dia ({refs.length}/{MAX_PER_DAY})
            </legend>
            {refs.length ? (
              <ul className="chips" aria-label="Capítulos escolhidos, na ordem de leitura">
                {refs.map((r) => (
                  <li key={key(r)}>
                    <button type="button" className="chip on" onClick={() => remove(r)} aria-label={`Remover ${formatChapterRef(r.bookId, r.chapter)}`}>
                      {formatChapterRef(r.bookId, r.chapter)} ×
                    </button>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="subtle">Nenhum capítulo neste dia. Use as sugestões ou escolha livro e capítulo abaixo.</p>
            )}
            {suggestions.length ? (
              <div className="chips" role="group" aria-label="Continuar a sequência">
                {suggestions.map((r) => (
                  <button key={key(r)} type="button" className="chip" disabled={full} onClick={() => add(r)}>
                    + {formatChapterRef(r.bookId, r.chapter)}
                  </button>
                ))}
              </div>
            ) : null}
            <label className="field space">
              Livro
              <select value={bookId} onChange={(e) => setBookId(Number(e.target.value))}>
                {(["AT", "NT"] as const).map((t) => (
                  <optgroup key={t} label={t === "AT" ? "Antigo Testamento" : "Novo Testamento"}>
                    {BOOKS.filter((b) => b.testament === t).map((b) => (
                      <option key={b.id} value={b.id}>
                        {b.name}
                      </option>
                    ))}
                  </optgroup>
                ))}
              </select>
            </label>
            <div className="chips" role="group" aria-label={`Capítulos de ${book.name}`}>
              {Array.from({ length: book.chapters }, (_, i) => {
                const r = { bookId, chapter: i + 1 };
                const on = chosen.has(key(r));
                const elsewhere = usedElsewhere.get(key(r));
                return (
                  <button
                    key={i}
                    type="button"
                    className={`chip${on ? " on" : ""}${elsewhere ? " used" : ""}`}
                    aria-pressed={on}
                    aria-label={`${book.name} ${i + 1}${elsewhere ? `, já no dia ${shortDate(elsewhere)}` : ""}`}
                    title={elsewhere ? `Já no dia ${shortDate(elsewhere)}` : undefined}
                    disabled={!on && full}
                    onClick={() => (on ? remove(r) : add(r))}
                  >
                    {i + 1}
                  </button>
                );
              })}
            </div>
            <p className="subtle">Tracejado: capítulo que já está em outro dia do plano.</p>
          </fieldset>
          <p className="subtle space" id="plan-error" role="alert">
            {error}
          </p>
          <div className="actions">
            {plan.isCurrent ? null : (
              <button
                type="button"
                className="btn secondary"
                disabled={busy}
                onClick={() =>
                  window.confirm(`Apagar o plano "${plan.title}"? Os dias e as marcações de leitura dos membros neste plano serão apagados. Não dá para desfazer.`) &&
                  run(async () => {
                    await call(`/api/admin/plans/${plan.id}`, "DELETE");
                    router.push("/planos");
                    return "Plano apagado.";
                  })
                }
              >
                Apagar plano
              </button>
            )}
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
              (!days.length || window.confirm("Substituir os dias do rascunho pelo calendário 2027 do folheto? O que está publicado só muda quando você publicar.")) &&
              run(async () => {
                const r = await call(`/api/admin/plans/${plan.id}/import-reference`, "POST");
                return `Calendário 2027 carregado no rascunho (${r.days} dias). Revise e publique.`;
              })
            }
          >
            Carregar calendário 2027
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
                  <small>{d.refs.map((r) => formatChapterRef(r.bookId, r.chapter)).join(" · ")}</small>
                </span>
                <span className="badge">{d.refs.length} cap.</span>
              </li>
            ))}
          </ul>
        ) : (
          <p className="empty">Nenhum dia cadastrado. Carregue o calendário 2027 ou monte um dia acima.</p>
        )}
      </section>
    </>
  );
}
