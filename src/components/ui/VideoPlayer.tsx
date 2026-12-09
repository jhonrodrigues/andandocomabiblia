"use client";

import { useState } from "react";
import Link from "next/link";
import { Icon } from "@/components/ui/Icon";

type VideoSource = { kind: "youtube"; id: string } | { kind: "local"; id: string };

export function VideoPlayer({ source, title, date }: { source: VideoSource; title: string; date: string }) {
  const [playing, setPlaying] = useState(false);
  const [error, setError] = useState(false);
  const watch = source.kind === "youtube" ? `https://www.youtube.com/watch?v=${source.id}` : null;
  return (
    <section className="video-immersive" aria-label="Vídeo do dia">
      <div className="video-viewer">
        <header className="video-viewer-header">
          <div className="video-brand"><span>ANDANDO COM A BÍBLIA</span><strong>Um momento na Palavra.</strong></div>
          <Link href="/" className="video-close" aria-label="Fechar vídeo e voltar ao início">
            <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round"><path d="M5 5l14 14M19 5 5 19" /></svg>
          </Link>
        </header>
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
          <video
            key={source.id}
            src={`/api/video/${source.id}`}
            controls
            playsInline
            autoPlay
            preload="metadata"
            aria-label={title}
            onError={() => { setPlaying(false); setError(true); }}
          >Seu navegador não consegue reproduzir este vídeo.</video>
        ) : (
          <div className="video-poster">
            <button type="button" className="video-play" aria-label={`Reproduzir ${title}`} onClick={() => { setError(false); setPlaying(true); }}>
              <Icon name="play" />
            </button>
            <span>{error ? "Não foi possível carregar. Toque para tentar novamente." : "Toque para assistir"}</span>
          </div>
        )}
        </div>
        <footer className="video-viewer-footer">
          <p className="video-date">{date}</p>
          <h1>{title}</h1>
          {watch ? <p className="video-fallback">Não conseguiu assistir?{" "}
        <a href={watch} target="_blank" rel="noopener noreferrer">
          Abrir direto no YouTube
        </a>
        .
          </p> : error ? <p className="video-fallback" role="alert">Não foi possível carregar o vídeo. Verifique sua conexão e tente novamente.</p> : null}
        </footer>
      </div>
    </section>
  );
}
