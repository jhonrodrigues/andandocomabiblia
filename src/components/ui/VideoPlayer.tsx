"use client";

import { useEffect, useRef, useState, type CSSProperties } from "react";
import Link from "next/link";
import { Icon } from "@/components/ui/Icon";
import { useToast } from "@/components/shell/Toast";
import { VideoComments } from "@/components/video/VideoComments";
import { startDailyVideo } from "@/modules/content/video-autoplay";

type VideoSource = { kind: "youtube"; id: string } | { kind: "local"; id: string };
export interface VideoSocial {
  likes: number;
  liked: boolean;
  saved: boolean;
  comments: number;
}

const jsonHeaders = { "Content-Type": "application/json" };
const compact = new Intl.NumberFormat("pt-BR", { notation: "compact", maximumFractionDigits: 1 });
const DOUBLE_TAP_MS = 260;

async function put(url: string, body: unknown) {
  const res = await fetch(url, { method: "PUT", headers: jsonHeaders, body: JSON.stringify(body) }).catch(() => null);
  return res?.ok ? await res.json().catch(() => null) : null;
}

export function VideoPlayer({ source, title, date, dateIso, social, embedded = false, active = true }: { source: VideoSource; title: string; date: string; dateIso: string; social: VideoSocial; embedded?: boolean; active?: boolean }) {
  const toast = useToast();
  const video = useRef<HTMLVideoElement>(null);
  const tapTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const busy = useRef({ like: false, save: false });
  const [playing, setPlaying] = useState(embedded);
  const [muted, setMuted] = useState(false);
  const [autoplayBlocked, setAutoplayBlocked] = useState(false);
  const [error, setError] = useState(false);
  const [paused, setPaused] = useState(false);
  const [progress, setProgress] = useState(0);
  const [portrait, setPortrait] = useState(true);
  const [liked, setLiked] = useState(social.liked);
  const [likes, setLikes] = useState(social.likes);
  const [saved, setSaved] = useState(social.saved);
  const [comments, setComments] = useState(social.comments);
  const [sheet, setSheet] = useState(false);
  const [burst, setBurst] = useState(0);
  const watch = source.kind === "youtube" ? `https://www.youtube.com/watch?v=${source.id}` : null;
  const local = source.kind === "local" && playing;

  useEffect(() => () => clearTimeout(tapTimer.current), []);

  useEffect(() => {
    const el = video.current;
    if (!embedded || !playing || source.kind !== "local" || !el) return;
    if (!active) { el.pause(); return; }
    let cancelled = false;
    el.muted = false;
    void startDailyVideo(el, () => !cancelled).then((result) => {
      if (cancelled) return;
      setMuted(result === "muted" || result === "blocked");
      setAutoplayBlocked(result === "blocked");
      if (result === "error") { setPlaying(false); setError(true); }
    });
    return () => { cancelled = true; el.pause(); };
  }, [embedded, playing, source.kind, active]);

  function resumeWithSound() {
    const el = video.current;
    if (!el) return;
    el.muted = false;
    setMuted(false);
    void el.play().then(() => setAutoplayBlocked(false)).catch(() => setAutoplayBlocked(true));
  }

  async function setLike(next: boolean) {
    if (busy.current.like) return;
    busy.current.like = true;
    const before = { liked, likes };
    setLiked(next);
    setLikes((n) => Math.max(0, n + (next ? 1 : -1)));
    const data = await put("/api/video-social/like", { date: dateIso, liked: next });
    busy.current.like = false;
    if (!data) {
      setLiked(before.liked);
      setLikes(before.likes);
      toast("Não foi possível curtir agora. Tente novamente.");
      return;
    }
    setLiked(data.liked);
    setLikes(data.likes);
  }

  async function setSave(next: boolean) {
    if (busy.current.save) return;
    busy.current.save = true;
    const before = saved;
    setSaved(next);
    const data = await put("/api/video-social/save", { date: dateIso, saved: next });
    busy.current.save = false;
    if (!data) {
      setSaved(before);
      toast("Não foi possível salvar agora. Tente novamente.");
      return;
    }
    toast(next ? "Vídeo salvo. Veja em Perfil, Vídeos salvos." : "Removido dos vídeos salvos.");
  }

  async function share() {
    const url = new URL(`/video?data=${dateIso}`, window.location.origin).toString();
    const data = { title, text: `${title} · Andando com a Bíblia`, url };
    if (navigator.share) {
      try {
        await navigator.share(data);
        return;
      } catch (err) {
        if ((err as Error).name === "AbortError") return;
      }
    }
    try {
      await navigator.clipboard.writeText(url);
      toast("Link copiado.");
    } catch {
      toast("Não foi possível compartilhar. Copie o endereço da página.");
    }
  }

  function togglePlay() {
    const el = video.current;
    if (!el) return;
    if (el.paused) void el.play().catch(() => undefined);
    else el.pause();
  }

  // Um toque pausa ou retoma; dois toques seguidos curtem, como nos apps de vídeo curto.
  function onStageTap() {
    if (tapTimer.current) {
      clearTimeout(tapTimer.current);
      tapTimer.current = undefined;
      setBurst((n) => n + 1);
      if (!liked) void setLike(true);
      return;
    }
    tapTimer.current = setTimeout(() => {
      tapTimer.current = undefined;
      togglePlay();
    }, DOUBLE_TAP_MS);
  }

  function seek(value: number) {
    const el = video.current;
    if (!el || !Number.isFinite(el.duration)) return;
    el.currentTime = (value / 1000) * el.duration;
    setProgress(value / 1000);
  }

  return (
    <section className="video-immersive" aria-label="Vídeo do dia" data-source={source.kind} data-embedded={embedded || undefined}>
      <div className="video-viewer">
        <div className="video-stage">
          {playing && source.kind === "youtube" ? (
            <iframe
              title={title}
              src={`https://www.youtube-nocookie.com/embed/${source.id}?autoplay=1&playsinline=1&rel=0`}
              allow="accelerometer; autoplay; encrypted-media; gyroscope; picture-in-picture; fullscreen"
              allowFullScreen
              referrerPolicy="strict-origin-when-cross-origin"
            />
          ) : playing ? (
            <>
              <video
                key={source.id}
                ref={video}
                src={`/api/video/${source.id}`}
                poster={embedded ? "/assets/Foto_Biblia_Hero.jpg" : undefined}
                data-fit={portrait ? "cover" : "contain"}
                playsInline
                autoPlay={!embedded}
                loop
                preload={embedded && !active ? "metadata" : "auto"}
                aria-label={title}
                onLoadedMetadata={(e) => setPortrait(e.currentTarget.videoWidth <= e.currentTarget.videoHeight)}
                onPlay={() => setPaused(false)}
                onPause={() => setPaused(true)}
                onTimeUpdate={(e) => setProgress(e.currentTarget.duration ? e.currentTarget.currentTime / e.currentTarget.duration : 0)}
                onError={() => {
                  setPlaying(false);
                  setError(true);
                }}
              >
                Seu navegador não consegue reproduzir este vídeo.
              </video>
              <button type="button" className="video-tap" aria-label={paused ? "Retomar vídeo" : "Pausar vídeo"} onClick={onStageTap} />
              {autoplayBlocked ? <button type="button" className="video-autoplay-blocked" onClick={resumeWithSound}>Toque para reproduzir o vídeo</button> : muted ? <button type="button" className="video-unmute" onClick={resumeWithSound}>Ativar som</button> : null}
              {paused ? (
                <span className="video-paused" aria-hidden="true">
                  <Icon name="play" />
                </span>
              ) : null}
            </>
          ) : (
            <div className="video-poster">
              <button
                type="button"
                className="video-play"
                aria-label={`Reproduzir ${title}`}
                onClick={() => {
                  setError(false);
                  setPlaying(true);
                }}
              >
                <Icon name="play" />
              </button>
              <span>{error ? "Não foi possível carregar. Toque para tentar novamente." : "Toque para assistir"}</span>
            </div>
          )}
          {burst ? (
            <span key={burst} className="video-burst" aria-hidden="true">
              <Icon name="heart" />
            </span>
          ) : null}
        </div>

        {!embedded ? <header className="video-top">
          <Link href="/" className="video-close" aria-label="Fechar vídeo e voltar ao início">
            <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round">
              <path d="M5 5l14 14M19 5 5 19" />
            </svg>
          </Link>
          <span className="video-brand">ANDANDO COM A BÍBLIA</span>
        </header> : null}

        <div className="video-caption">
          <p className="video-date">{date}</p>
          <h1>{title}</h1>
          {watch ? (
            <p className="video-fallback">
              Não conseguiu assistir?{" "}
              <a href={watch} target="_blank" rel="noopener noreferrer">
                Abrir direto no YouTube
              </a>
              .
            </p>
          ) : error ? (
            <p className="video-fallback" role="alert">
              Não foi possível carregar o vídeo. Verifique sua conexão e tente novamente.
            </p>
          ) : null}
        </div>

        <div className="video-rail" role="group" aria-label="Ações do vídeo">
          <button type="button" className="video-act" data-kind="like" aria-pressed={liked} aria-label={liked ? "Descurtir" : "Curtir"} onClick={() => void setLike(!liked)}>
            <Icon name="heart" />
            <span>{compact.format(likes)}</span>
          </button>
          <button type="button" className="video-act" aria-label={`Comentários (${comments})`} aria-haspopup="dialog" onClick={() => setSheet(true)}>
            <Icon name="comment" />
            <span>{compact.format(comments)}</span>
          </button>
          <button type="button" className="video-act" aria-label="Compartilhar" onClick={() => void share()}>
            <Icon name="share" />
          </button>
          <button type="button" className="video-act" aria-pressed={saved} aria-label={saved ? "Remover dos salvos" : "Salvar vídeo"} onClick={() => void setSave(!saved)}>
            <Icon name="save" />
          </button>
        </div>

        {local ? (
          <input
            className="video-progress"
            type="range"
            min={0}
            max={1000}
            step={1}
            value={Math.round(progress * 1000)}
            aria-label="Posição do vídeo"
            style={{ "--p": `${(progress * 100).toFixed(2)}%` } as CSSProperties}
            onChange={(e) => seek(Number(e.target.value))}
          />
        ) : null}

        <VideoComments date={dateIso} open={sheet} onClose={() => setSheet(false)} onTotal={setComments} />
      </div>
    </section>
  );
}
