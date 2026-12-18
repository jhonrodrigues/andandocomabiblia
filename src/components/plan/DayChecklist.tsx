"use client";

import Link from "next/link";
import { useState } from "react";
import { Icon } from "@/components/ui/Icon";
import { Meter, PageHead } from "@/components/ui/primitives";
import { useToast } from "@/components/shell/Toast";
import { DayCelebration } from "./DayCelebration";
import { readerHref } from "@/modules/reading/links";

interface Chapter {
  bookId: number;
  chapter: number;
  reference: string;
  read: boolean;
}

export function DayChecklist({
  date,
  dateLabel,
  isToday,
  chapters: initial,
}: {
  date: string;
  dateLabel: string;
  isToday: boolean;
  chapters: Chapter[];
}) {
  const [chapters, setChapters] = useState(initial);
  const [pending, setPending] = useState<string | null>(null);
  const [error, setError] = useState("");
  const [celebrating, setCelebrating] = useState(false);
  const toast = useToast();
  const done = chapters.filter((c) => c.read).length;
  const complete = chapters.length > 0 && done === chapters.length;

  async function toggle(c: Chapter) {
    const key = `${c.bookId}:${c.chapter}`;
    setPending(key);
    setError("");
    const before = chapters;
    // Atualização otimista: o servidor confirma (ou desfaz) logo em seguida.
    setChapters((prev) => prev.map((p) => (p.bookId === c.bookId && p.chapter === c.chapter ? { ...p, read: !c.read } : p)));
    try {
      const res = await fetch("/api/progress", {
        method: c.read ? "DELETE" : "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ date, bookId: c.bookId, chapter: c.chapter }),
      });
      if (!res.ok) throw new Error();
      const { day } = (await res.json()) as { day: { complete: boolean; chapters: { bookId: number; chapter: number; read: boolean }[] } };
      setChapters((prev) =>
        prev.map((p) => ({ ...p, read: day.chapters.find((d) => d.bookId === p.bookId && d.chapter === p.chapter)?.read ?? p.read })),
      );
      setCelebrating(!c.read && day.complete);
      toast(c.read ? "Marcação removida." : "Capítulo marcado como lido.");
    } catch {
      setChapters(before);
      setError("Não foi possível salvar agora. Sua marcação não foi alterada. Tente novamente.");
    } finally {
      setPending(null);
    }
  }

  return (
    <>
      <PageHead title={isToday ? "Leitura de hoje" : "Leitura do dia"} detail={dateLabel} back={isToday ? "/biblia" : "/plano"} />
      <section className="panel article">
        <div className="progress-top">
          <span className="box-icon">
            <Icon name="book" />
          </span>
          <span>
            <strong>Capítulos do dia</strong>
            <small>
              {done} de {chapters.length} capítulos lidos
            </small>
          </span>
        </div>
        <Meter value={done} max={chapters.length} label="Capítulos lidos no dia" />
      </section>
      <fieldset className="checklist space" aria-label="Marcação de capítulos">
        {chapters.map((c, i) => {
          const key = `${c.bookId}:${c.chapter}`;
          return (
            <div className="chapter" key={key}>
              <Link
                className="day-chapter-link"
                aria-label={`Abrir ${c.reference}`}
                href={readerHref({ bookId: c.bookId, chapter: c.chapter, date })}
              >
                <span className="box-icon"><Icon name="book" /></span>
                <span><b>{c.reference}</b><small>{c.read ? "Leitura concluída" : "Abrir capítulo"}</small></span>
                <Icon name="next" />
              </Link>
              <label className="chapter-read-toggle" htmlFor={`chapter-${i}`}>
                <input type="checkbox" id={`chapter-${i}`} checked={c.read} disabled={pending !== null} onChange={() => toggle(c)} />
                <span>{c.read ? "Lido" : "Marcar lido"}</span><span className="sr-only"> {c.reference}</span>
              </label>
            </div>
          );
        })}
      </fieldset>
      {error ? (
        <p className="status error" role="alert">
          {error}
        </p>
      ) : null}
      {complete ? (
        <p className="status" role="status">
          Leitura concluída. Seu progresso foi atualizado.
        </p>
      ) : null}
      {celebrating ? <DayCelebration /> : null}
      <div className="actions">
        <Link href="/plano" className="btn secondary">
          <Icon name="cal" />
          Ver calendário
        </Link>
      </div>
    </>
  );
}
