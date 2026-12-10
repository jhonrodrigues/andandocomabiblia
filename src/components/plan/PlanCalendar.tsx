"use client";

import Link from "next/link";
import { useState } from "react";
import { Icon } from "@/components/ui/Icon";
import { addDays, fromDateOnly, longDate, monthTitle, toDateOnly } from "@/lib/dates";
import { readerHref } from "@/modules/reading/links";

export interface CalendarDay {
  date: string;
  complete: boolean;
  done: number;
  total: number;
  chapters: { bookId: number; chapter: number; reference: string; read: boolean }[];
}

export function PlanCalendar({ days, initial, startDate, durationDays }: { days: CalendarDay[]; initial: string; startDate: string; durationDays: number }) {
  const [selected, setSelected] = useState<string | null>(initial);
  const [month, setMonth] = useState(initial.slice(0, 7));
  const endDate = addDays(startDate, durationDays - 1);
  const first = fromDateOnly(`${month}-01`);
  const startWeekday = first.getUTCDay();
  const monthEnd = new Date(first);
  monthEnd.setUTCMonth(monthEnd.getUTCMonth() + 1);
  const monthDays: string[] = [];
  for (let d = new Date(first); d < monthEnd; d.setUTCDate(d.getUTCDate() + 1)) monthDays.push(toDateOnly(d));
  const current = days.find((d) => d.date === selected && d.date.startsWith(month));

  function changeMonth(delta: number) {
    const target = new Date(first);
    target.setUTCMonth(target.getUTCMonth() + delta);
    const nextMonth = toDateOnly(target).slice(0, 7);
    setMonth(nextMonth);
    setSelected(days.find((d) => d.date.startsWith(nextMonth))?.date ?? null);
  }

  return (
    <section className="panel space plan-calendar">
      <div className="plan-month-head">
        <button className="round" type="button" aria-label="Mês anterior" disabled={month <= startDate.slice(0, 7)} onClick={() => changeMonth(-1)}><Icon name="back" /></button>
        <h2 className="heading">{monthTitle(`${month}-01`)}</h2>
        <button className="round" type="button" aria-label="Próximo mês" disabled={month >= endDate.slice(0, 7)} onClick={() => changeMonth(1)}><Icon name="arrow" /></button>
      </div>
      <div className="plan-weekdays" aria-hidden="true">{["D", "S", "T", "Q", "Q", "S", "S"].map((d, i) => <span key={i}>{d}</span>)}</div>
      <div className="day-grid plan-month-grid">
        {Array.from({ length: startWeekday }, (_, i) => <span key={`empty-${i}`} />)}
        {monthDays.map((date) => {
          const entry = days.find((d) => d.date === date);
          return <button key={date} type="button" className={`day${entry?.complete ? " done" : ""}${entry && entry.done > 0 && !entry.complete ? " partial" : ""}`}
            disabled={!entry} aria-pressed={selected === date} aria-label={`${longDate(date)}, ${!entry ? "leitura não publicada" : entry.complete ? "leitura concluída" : entry.done ? "leitura em andamento" : "leitura disponível"}`} onClick={() => setSelected(date)}>
            <span>{Number(date.slice(-2))}</span><i />
          </button>;
        })}
      </div>
      <p className="plan-legend"><span>● Concluído</span><span>◐ Em andamento</span><span>— Não publicado</span></p>
      {current ? <div className="plan-day-detail">
        <h3>{longDate(current.date)}</h3><p className="subtle">{current.done} de {current.total} capítulos lidos</p>
        <div className="stack space">{current.chapters.map((c) => <Link key={`${c.bookId}:${c.chapter}`} className="row" href={readerHref({ bookId: c.bookId, chapter: c.chapter, date: current.date })}>
          <span className="box-icon"><Icon name={c.read ? "check" : "book"} /></span><span><strong>{c.reference}</strong><small>{c.read ? "Lido" : "Abrir capítulo"}</small></span><Icon name="next" className="chev" />
        </Link>)}</div>
        <div className="actions"><Link href={`/leitura/${current.date}`} className="btn secondary">Ver lista do dia</Link></div>
      </div> : <p className="empty">Nenhuma leitura publicada neste mês.</p>}
    </section>
  );
}
