"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useToast } from "@/components/shell/Toast";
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
  const [drag, setDrag] = useState(0);
  const [dragging, setDragging] = useState(false);
  const start = useRef<{ x: number; y: number; scrollTop: number; time: number } | null>(null);
  const textScroll = useRef<HTMLDivElement>(null);
  const router = useRouter();
  const toast = useToast();
  const kind = kinds[index];

  async function finish() {
    const res = await fetch("/api/devotional/complete", { method: "POST" }).catch(() => null);
    // Sem registro não sai calado: a pessoa perderia o dia sem saber.
    if (!res?.ok) return toast("Não foi possível registrar. Tente novamente.");
    toast("Devocional concluído.");
    router.push("/");
  }

  function touchStart(event: TouchEvent<HTMLElement>) {
    if (event.touches.length !== 1) { start.current = null; setDragging(false); setDrag(0); return; }
    const target = event.target as HTMLElement;
    if (target.closest("dialog, a, input, select, textarea, button:not(.video-tap)")) return;
    const touch = event.touches.length === 1 ? event.touches[0] : null;
    if (!touch) return;
    start.current = { x: touch.clientX, y: touch.clientY, scrollTop: textScroll.current?.scrollTop ?? 0, time: performance.now() };
    setDragging(true);
  }
  function touchMove(event: TouchEvent<HTMLElement>) {
    if (event.touches.length !== 1) { start.current = null; setDragging(false); setDrag(0); return; }
    const origin = start.current;
    const touch = event.touches.length === 1 ? event.touches[0] : null;
    if (!origin || !touch) return;
    const dx = touch.clientX - origin.x;
    const dy = touch.clientY - origin.y;
    if (Math.abs(dy) < Math.abs(dx) * 1.4 || (kind === "devotional" && (dy < 0 || origin.scrollTop > 2 || (textScroll.current?.scrollTop ?? 0) > 2)) || (dy > 0 && index === 0) || (dy < 0 && index === kinds.length - 1)) { setDrag(0); return; }
    setDrag(dy);
  }
  function touchEnd(event: TouchEvent<HTMLElement>) {
    const origin = start.current;
    start.current = null;
    setDragging(false);
    setDrag(0);
    if (!origin || event.touches.length || event.changedTouches.length !== 1) return;
    const touch = event.changedTouches[0];
    const dx = touch.clientX - origin.x;
    const dy = touch.clientY - origin.y;
    const fast = Math.abs(dy) >= 35 && Math.abs(dy) / Math.max(1, performance.now() - origin.time) > 0.45;
    if ((Math.abs(dy) < 70 && !fast) || Math.abs(dy) < Math.abs(dx) * 1.4) return;
    // No texto, o gesto pertence à rolagem; voltar só no início da reflexão.
    if (kind === "devotional" && (dy < 0 || origin.scrollTop > 2 || (textScroll.current?.scrollTop ?? 0) > 2)) return;
    setIndex((current) => Math.max(0, Math.min(kinds.length - 1, current + (dy < 0 ? 1 : -1))));
  }

  return (
    <section className={`daily-immersive daily-kind-${kind}`} aria-label="Devocional de hoje" onTouchStart={touchStart} onTouchMove={touchMove} onTouchEnd={touchEnd} onTouchCancel={() => { start.current = null; setDragging(false); setDrag(0); }}>
      <div className="daily-screen">
        {kinds.map((stage, i) => <div key={stage} className="daily-stage" data-active={i === index} data-dragging={dragging} inert={i !== index} aria-hidden={i !== index} style={{ transform: `translateY(calc(${(i - index) * 100}% + ${drag}px))` }}>
        {stage === "verse" && verse ? (
          <div className="daily-verse" style={verse.image ? { backgroundImage: `linear-gradient(180deg, #11253299, #112532b8), url('${verse.image}')` } : undefined}>
            <div className="daily-verse-copy">
              <h1 className="daily-label">Versículo do dia</h1>
              <blockquote>“{verse.body}”</blockquote>
              <p className="daily-reference">{verse.title}{verse.edition ? ` · ${verse.edition}` : ""}</p>
              <Link className="daily-share" href="/versiculo">Criar imagem para compartilhar</Link>
            </div>
          </div>
        ) : stage === "video" && video ? (
          video.source.kind === "local" || i === index ? <VideoPlayer source={video.source} title={video.title} date={dateLabel} dateIso={date} social={video.social} embedded active={i === index} /> : <div className="daily-video-placeholder" />
        ) : stage === "devotional" && devotional ? (
          <div className="daily-text-scroll" ref={textScroll} tabIndex={0} aria-label="Texto da reflexão">
            <article className="daily-text">
              <p className="daily-label">Reflexão do dia</p>
              <h1>{devotional.title}</h1>
              {devotional.body.split(/\n{2,}/).map((p, i) => <p key={i}>{p}</p>)}
              <p className="daily-end">Fim do devocional de hoje</p>
            </article>
          </div>
        ) : null}
        </div>)}
        <header className="daily-header">
          <Link href="/" className="daily-close" aria-label="Fechar devocional e voltar ao início">×</Link>
          <span>Devocional de hoje</span>
          <span>{index + 1} de {kinds.length}</span>
        </header>
        <span className="sr-only" role="status" aria-live="polite">{names[kind]}: etapa {index + 1} de {kinds.length}</span>
        <nav className="daily-controls" aria-label="Etapas do devocional">
          {index > 0 ? <button type="button" onClick={() => setIndex(index - 1)} aria-label={`Etapa anterior: ${names[kinds[index - 1]]}`}>↑ <span>Anterior</span></button> : <span />}
          {kinds.length > 1 ? <span className="daily-hint" aria-hidden="true">Deslize</span> : null}
          {index < kinds.length - 1 ? <button type="button" onClick={() => setIndex(index + 1)} aria-label={`Próxima etapa: ${names[kinds[index + 1]]}`}><span>{names[kinds[index + 1]]}</span> ↓</button> : <button type="button" onClick={() => void finish()}>Concluir</button>}
        </nav>
      </div>
    </section>
  );
}
