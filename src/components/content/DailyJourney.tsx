"use client";

import Link from "next/link";
import { useRef, useState, type TouchEvent } from "react";
import { VideoPlayer, type VideoSocial } from "@/components/ui/VideoPlayer";
import { dailyJourneyKinds } from "@/modules/content/daily-journey";

type TextContent = { title: string; body: string; edition: string | null; image?: string | null };
type VideoContent = { title: string; source: { kind: "youtube" | "local"; id: string }; social: VideoSocial };
const names = { verse: "Versículo", video: "Vídeo", devotional: "Reflexão" } as const;

export function DailyJourney({ verse, video, devotional, date, dateLabel }: {
  verse: TextContent | null; video: VideoContent | null; devotional: TextContent | null; date: string; dateLabel: string;
}) {
  const kinds = dailyJourneyKinds({ verse: !!verse, video: !!video, devotional: !!devotional });
  const [index, setIndex] = useState(0);
  const start = useRef<{ x: number; y: number; scrollTop: number } | null>(null);
  const textScroll = useRef<HTMLDivElement>(null);
  const kind = kinds[index];

  function touchStart(event: TouchEvent<HTMLElement>) {
    const target = event.target as HTMLElement;
    if (target.closest("dialog, a, input, select, textarea, button:not(.video-tap)")) return;
    const touch = event.touches[0];
    start.current = { x: touch.clientX, y: touch.clientY, scrollTop: textScroll.current?.scrollTop ?? 0 };
  }
  function touchEnd(event: TouchEvent<HTMLElement>) {
    const origin = start.current;
    start.current = null;
    if (!origin) return;
    const touch = event.changedTouches[0];
    const dx = touch.clientX - origin.x;
    const dy = touch.clientY - origin.y;
    if (Math.abs(dy) < 70 || Math.abs(dy) < Math.abs(dx) * 1.4) return;
    // No texto, o gesto pertence à rolagem; voltar só no início da reflexão.
    if (kind === "devotional" && (dy < 0 || origin.scrollTop > 2 || (textScroll.current?.scrollTop ?? 0) > 2)) return;
    setIndex((current) => Math.max(0, Math.min(kinds.length - 1, current + (dy < 0 ? 1 : -1))));
  }

  return (
    <section className={`daily-immersive daily-kind-${kind}`} aria-label="Devocional de hoje" onTouchStart={touchStart} onTouchEnd={touchEnd} onTouchCancel={() => { start.current = null; }}>
      <div className="daily-screen">
        {kind === "verse" && verse ? (
          <div className="daily-verse" style={verse.image ? { backgroundImage: `linear-gradient(180deg, #11253299, #112532b8), url('${verse.image}')` } : undefined}>
            <div className="daily-verse-copy">
              <h1 className="daily-label">Versículo do dia</h1>
              <blockquote>“{verse.body}”</blockquote>
              <p className="daily-reference">{verse.title}{verse.edition ? ` · ${verse.edition}` : ""}</p>
              <Link className="daily-share" href="/versiculo">Criar imagem para compartilhar</Link>
            </div>
          </div>
        ) : kind === "video" && video ? (
          <VideoPlayer source={video.source} title={video.title} date={dateLabel} dateIso={date} social={video.social} embedded />
        ) : kind === "devotional" && devotional ? (
          <div className="daily-text-scroll" ref={textScroll} tabIndex={0} aria-label="Texto da reflexão">
            <article className="daily-text">
              <p className="daily-label">Reflexão do dia</p>
              <h1>{devotional.title}</h1>
              {devotional.body.split(/\n{2,}/).map((p, i) => <p key={i}>{p}</p>)}
              <p className="daily-end">Fim do devocional de hoje</p>
            </article>
          </div>
        ) : null}
        <header className="daily-header">
          <Link href="/" className="daily-close" aria-label="Fechar devocional e voltar ao início">×</Link>
          <span>Devocional de hoje</span>
          <span>{index + 1} de {kinds.length}</span>
        </header>
        <span className="sr-only" role="status" aria-live="polite">{names[kind]}: etapa {index + 1} de {kinds.length}</span>
        <nav className="daily-controls" aria-label="Etapas do devocional">
          {index > 0 ? <button type="button" onClick={() => setIndex(index - 1)} aria-label={`Etapa anterior: ${names[kinds[index - 1]]}`}>↑ <span>Anterior</span></button> : <span />}
          {kinds.length > 1 ? <span className="daily-hint" aria-hidden="true">Deslize</span> : null}
          {index < kinds.length - 1 ? <button type="button" onClick={() => setIndex(index + 1)} aria-label={`Próxima etapa: ${names[kinds[index + 1]]}`}><span>{names[kinds[index + 1]]}</span> ↓</button> : <Link href="/">Concluir</Link>}
        </nav>
      </div>
    </section>
  );
}
