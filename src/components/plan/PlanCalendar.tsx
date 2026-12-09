"use client";

import Link from "next/link";
import { useState } from "react";
import { Icon } from "@/components/ui/Icon";

export interface CalendarDay {
  date: string;
  weekday: string;
  dayOfMonth: string;
  month: string; // "Janeiro de 2027"
  label: string; // "3 de janeiro de 2027"
  complete: boolean;
  chapters: string;
}

export function PlanCalendar({ days, initial }: { days: CalendarDay[]; initial: string }) {
  const [selected, setSelected] = useState(initial);
  const months = [...new Set(days.map((d) => d.month))];
  const current = days.find((d) => d.date === selected) ?? days[0];

  return (
    <section className="panel space">
      {months.map((month) => {
        const inMonth = days.filter((d) => d.month === month);
        return (
          <div key={month}>
            <h2 className="heading">{month}</h2>
            <p className="subtle">
              {inMonth.length} {inMonth.length === 1 ? "dia publicado" : "dias publicados"} do plano oficial
            </p>
            <div className="day-grid">
              {inMonth.map((d) => (
                <button
                  key={d.date}
                  type="button"
                  className={`day${d.complete ? " done" : ""}`}
                  aria-pressed={selected === d.date}
                  aria-label={`${d.label}${d.complete ? ", leitura concluída" : ""}`}
                  onClick={() => setSelected(d.date)}
                >
                  <small>{d.weekday}</small>
                  <span>{d.dayOfMonth}</span>
                  <i />
                </button>
              ))}
            </div>
          </div>
        );
      })}
      <strong>{current.label}</strong>
      <p className="subtle">{current.chapters}</p>
      <div className="actions">
        <Link href={`/leitura/${current.date}`} className="btn primary">
          <Icon name="book" />
          Abrir leitura
        </Link>
      </div>
    </section>
  );
}
