"use client";

import { useState } from "react";
import Link from "next/link";
import { Icon } from "@/components/ui/Icon";

export function VideoPlayer({ id, title, date }: { id: string; title: string; date: string }) {
  const [playing, setPlaying] = useState(false);
  const watch = `https://www.youtube.com/watch?v=${id}`;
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
        {playing ? (
          <iframe
            title={title}
            src={`https://www.youtube-nocookie.com/embed/${id}?autoplay=1&playsinline=1&rel=0`}
            allow="accelerometer; autoplay; encrypted-media; gyroscope; picture-in-picture; fullscreen"
            allowFullScreen
            referrerPolicy="strict-origin-when-cross-origin"
          />
        ) : (
          <div className="video-poster">
            <button type="button" className="video-play" aria-label={`Reproduzir ${title}`} onClick={() => setPlaying(true)}>
              <Icon name="play" />
            </button>
            <span>Toque para assistir</span>
          </div>
        )}
        </div>
        <footer className="video-viewer-footer">
          <p className="video-date">{date}</p>
          <h1>{title}</h1>
          <p className="video-fallback">Não conseguiu assistir?{" "}
        <a href={watch} target="_blank" rel="noopener noreferrer">
          Abrir direto no YouTube
        </a>
        .
          </p>
        </footer>
      </div>
    </section>
  );
}
