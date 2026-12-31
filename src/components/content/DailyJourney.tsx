"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useToast } from "@/components/shell/Toast";
import { useEffect, useRef, useState, type TouchEvent } from "react";
import { VideoPlayer, type VideoSocial } from "@/components/ui/VideoPlayer";
import { dailyJourneyKinds } from "@/modules/content/daily-journey";

type TextContent = { title: string; body: string; edition: string | null; author?: string | null; image?: string | null };
type VideoContent = { title: string; source: { kind: "youtube" | "local"; id: string }; social?: VideoSocial };
const names = { verse: "Versículo", video: "Vídeo", devotional: "Reflexão", prayer: "Oração" } as const;

function PreviewVideo({ video, active }: { video: VideoContent; active: boolean }) {
  if (!active) return <div className="daily-video-placeholder" />;
  return (
    <div className="daily-preview-video">
      {video.source.kind === "local"
        ? <video controls playsInline preload="metadata" aria-label={video.title} src={`/api/admin/video/${video.source.id}/preview`} />
        : <iframe title={video.title} src={`https://www.youtube-nocookie.com/embed/${video.source.id}`} allowFullScreen referrerPolicy="strict-origin-when-cross-origin" />}
      <h1>{video.title}</h1>
    </div>
  );
}

export function DailyJourney({ verse, video, devotional, prayer, date, dateLabel, past = false, onClosePreview, shareUrl }: {
  verse: TextContent | null; video: VideoContent | null; devotional: TextContent | null; prayer: TextContent | null; date: string; dateLabel: string;
  /** Dia anterior: só para rever, sem registrar conclusão. */
  past?: boolean;
  /** Prévia no portal: mesma tela, sem registrar conclusão nem interações. */
  onClosePreview?: () => void;
  shareUrl?: string;
}) {
  const kinds = dailyJourneyKinds({ verse: !!verse, video: !!video, devotional: !!devotional, prayer: !!prayer });
  const [index, setIndex] = useState(0);
  const [drag, setDrag] = useState(0);
  const [dragging, setDragging] = useState(false);
  const start = useRef<{ x: number; y: number; atTop: boolean; atEnd: boolean; time: number } | null>(null);
  const textScroll = useRef<HTMLDivElement>(null);
  const doneTitle = useRef<HTMLHeadingElement>(null);
  const sending = useRef(false);
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);
  const toast = useToast();
  const router = useRouter();
  const home = past ? "/devocional/anteriores" : "/";
  const heading = past ? `Devocional de ${dateLabel}` : "Devocional de hoje";
  const kind = kinds[index];
  const position = done ? kinds.length : index;
  const last = index === kinds.length - 1;
  const texts = { devotional, prayer };

  // O botão usado some na confirmação: o foco precisa ir para ela.
  useEffect(() => { if (done) doneTitle.current?.focus({ preventScroll: true }); }, [done]);

  async function finish() {
    if (onClosePreview) return onClosePreview();
    if (past) return router.push(home);
    if (sending.current) return;
    sending.current = true;
    setBusy(true);
    const res = await fetch("/api/devotional/complete", { method: "POST" }).catch(() => null);
    sending.current = false;
    setBusy(false);
    // Sem registro não sai calado: a pessoa perderia o dia sem saber.
    if (!res?.ok) return toast("Não foi possível registrar. Tente novamente.");
    setDone(true);
  }

  function textEdges() {
    const el = textScroll.current;
    return { atTop: !el || el.scrollTop <= 2, atEnd: !el || el.scrollHeight - el.clientHeight - el.scrollTop <= 2 };
  }
  // Nos textos, o gesto pertence à rolagem; só troca de etapa se começou e terminou na borda.
  function canSwipe(dy: number, origin: { atTop: boolean; atEnd: boolean }) {
    const now = textEdges();
    return dy < 0 ? origin.atEnd && now.atEnd : origin.atTop && now.atTop;
  }

  function touchStart(event: TouchEvent<HTMLElement>) {
    if (done || busy || event.touches.length !== 1) { start.current = null; setDragging(false); setDrag(0); return; }
    const target = event.target as HTMLElement;
    if (target.closest("dialog, a, input, select, textarea, button:not(.video-tap)")) return;
    const touch = event.touches.length === 1 ? event.touches[0] : null;
    if (!touch) return;
    start.current = { x: touch.clientX, y: touch.clientY, ...textEdges(), time: performance.now() };
    setDragging(true);
  }
  function touchMove(event: TouchEvent<HTMLElement>) {
    if (event.touches.length !== 1) { start.current = null; setDragging(false); setDrag(0); return; }
    const origin = start.current;
    const touch = event.touches.length === 1 ? event.touches[0] : null;
    if (!origin || !touch) return;
    const dx = touch.clientX - origin.x;
    const dy = touch.clientY - origin.y;
    if (Math.abs(dy) < Math.abs(dx) * 1.4 || !canSwipe(dy, origin) || (dy > 0 && index === 0) || (dy < 0 && last)) { setDrag(0); return; }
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
    if (!canSwipe(dy, origin)) return;
    if (dy < 0 && last) return void finish();
    setIndex((current) => Math.max(0, Math.min(kinds.length - 1, current + (dy < 0 ? 1 : -1))));
  }

  return (
    <section className={`daily-immersive daily-kind-${done ? "done" : kind === "devotional" || kind === "prayer" ? "text" : kind}`} aria-label={heading} onTouchStart={touchStart} onTouchMove={touchMove} onTouchEnd={touchEnd} onTouchCancel={() => { start.current = null; setDragging(false); setDrag(0); }}>
      <div className="daily-screen">
        {kinds.map((stage, i) => <div key={stage} className="daily-stage" data-active={!done && i === index} data-dragging={dragging} inert={done || i !== index} aria-hidden={done || i !== index} style={{ transform: `translateY(calc(${(i - position) * 100}% + ${drag}px))` }}>
        {stage === "verse" && verse ? (
          <div className="daily-verse" style={verse.image ? { backgroundImage: `linear-gradient(180deg, #11253299, #112532b8), url('${verse.image}')` } : undefined}>
            <div className="daily-verse-copy">
              <h1 className="daily-label">Versículo do dia</h1>
              <blockquote>“{verse.body}”</blockquote>
              <p className="daily-reference">{verse.title}{verse.edition ? ` · ${verse.edition}` : ""}</p>
              {onClosePreview || past ? null : <Link className="daily-share" href="/versiculo">Criar imagem para compartilhar</Link>}
            </div>
          </div>
        ) : stage === "video" && video ? (
          !video.social ? <PreviewVideo video={video} active={i === index} /> : video.source.kind === "local" || (!done && i === index) ? <VideoPlayer source={video.source} title={video.title} date={dateLabel} dateIso={date} social={video.social} embedded active={!done && i === index} /> : <div className="daily-video-placeholder" />
        ) : (stage === "devotional" || stage === "prayer") && texts[stage] ? (
          <div className="daily-text-scroll" ref={i === index ? textScroll : undefined} tabIndex={0} role="region" aria-label={stage === "prayer" ? "Texto da oração" : "Texto da reflexão"}>
            <article className="daily-text">
              <p className="daily-label">{names[stage]} do dia</p>
              <h1>{texts[stage].title}</h1>
               {texts[stage].author ? <p className="subtle">Por {texts[stage].author}</p> : null}
               {stage === "devotional" && shareUrl && <p><a href={`https://wa.me/?text=${encodeURIComponent(`📖 Separei uma leitura rápida pra hoje:\n${shareUrl}`)}`} target="_blank" rel="noopener noreferrer">Compartilhar no WhatsApp</a></p>}
              {texts[stage].body.split(/\n{2,}/).map((p, i) => <p key={i}>{p}</p>)}
              <p className="daily-end">{i === kinds.length - 1 ? past ? "Fim do devocional" : "Fim do devocional de hoje" : "Fim da reflexão"}</p>
            </article>
          </div>
        ) : null}
        </div>)}
        <div className="daily-stage" data-active={done} inert={!done} aria-hidden={!done} style={{ transform: `translateY(${(kinds.length - position) * 100}%)` }}>
          {done ? <div className="daily-verse">
            <div className="daily-verse-copy">
              <span className="daily-done-mark" aria-hidden="true">✓</span>
              <h1 className="daily-done-title" ref={doneTitle} tabIndex={-1}>Devocional de hoje concluído!</h1>
               <p className="daily-reference">{dateLabel}</p>
              <Link className="btn primary daily-done-home" href="/">Voltar ao início</Link>
            </div>
          </div> : null}
        </div>
        <header className="daily-header">
          {onClosePreview ? <button type="button" className="daily-close" aria-label="Fechar prévia" onClick={onClosePreview}>×</button> : <Link href={home} className="daily-close" aria-label={past ? "Fechar e voltar aos devocionais anteriores" : "Fechar devocional e voltar ao início"}>×</Link>}
          <span>{past ? dateLabel : heading}</span>
          {done ? null : <span>{index + 1} de {kinds.length}</span>}
        </header>
        {done ? null : <><span className="sr-only" role="status" aria-live="polite">{names[kind]}: etapa {index + 1} de {kinds.length}</span>
        <nav className="daily-controls" aria-label="Etapas do devocional">
          {index > 0 ? <button type="button" disabled={busy} onClick={() => setIndex(index - 1)} aria-label={`Etapa anterior: ${names[kinds[index - 1]]}`}>↑ <span>Anterior</span></button> : <span />}
          <span className="daily-hint" aria-hidden="true">Deslize</span>
          {!last ? <button type="button" onClick={() => setIndex(index + 1)} aria-label={`Próxima etapa: ${names[kinds[index + 1]]}`}><span>{names[kinds[index + 1]]}</span> ↓</button> : <button type="button" disabled={busy} onClick={() => void finish()}>{onClosePreview ? "Fechar prévia" : past ? "Fechar" : busy ? "Registrando…" : "Concluir"}</button>}
        </nav></>}
      </div>
    </section>
  );
}
