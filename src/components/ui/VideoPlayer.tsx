"use client";

import { useState } from "react";
import { Icon } from "@/components/ui/Icon";

export function VideoPlayer({ id, title }: { id: string; title: string }) {
  const [playing, setPlaying] = useState(false);
  const watch = `https://www.youtube.com/watch?v=${id}`;
  return (
    <>
      <section className="player">
        {playing ? (
          <iframe
            title={title}
            src={`https://www.youtube-nocookie.com/embed/${id}?autoplay=1&rel=0`}
            allow="accelerometer; autoplay; encrypted-media; gyroscope; picture-in-picture; fullscreen"
            allowFullScreen
            referrerPolicy="strict-origin-when-cross-origin"
          />
        ) : (
          <button type="button" className="play" aria-label={`Reproduzir ${title}`} onClick={() => setPlaying(true)}>
            <Icon name="play" />
          </button>
        )}
      </section>
      <p className="subtle space">
        O vídeo não carrega?{" "}
        <a href={watch} target="_blank" rel="noopener noreferrer">
          Abrir direto no YouTube
        </a>
        .
      </p>
    </>
  );
}
