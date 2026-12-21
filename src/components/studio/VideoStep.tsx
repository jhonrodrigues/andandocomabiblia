"use client";

import { useState } from "react";
import { youtubeId } from "@/modules/content/youtube";
import { parseLocalVideoRef } from "@/modules/video/contracts";
import type { Fields } from "./ContentStudio";
import type { VideoUploadState } from "./useVideoUpload";

/** Uma única frase sobre a situação do vídeo, usada na etapa e na revisão. */
export function videoStatus(body: string, v: VideoUploadState): { tone: "idle" | "busy" | "ready" | "error"; text: string } {
  if (v.progress !== null) return { tone: "busy", text: v.progress < 100 ? `Enviando ${v.progress}%` : "Recebendo o vídeo…" };
  if (v.error) return { tone: "error", text: v.error };
  if (youtubeId(body)) return { tone: "ready", text: "Vídeo do YouTube pronto" };
  if (!parseLocalVideoRef(body) || !v.asset) return { tone: "idle", text: "Nenhum vídeo ainda" };
  if (v.asset.status === "READY") return { tone: "ready", text: "Vídeo pronto" };
  if (v.asset.status === "FAILED") return { tone: "error", text: v.asset.error ?? "Não foi possível preparar este vídeo." };
  return { tone: "busy", text: "Vídeo recebido. Estamos preparando, pode continuar." };
}

export function VideoStep({ fields, update, upload }: { fields: Fields; update: (patch: Partial<Fields>) => void; upload: VideoUploadState }) {
  const local = parseLocalVideoRef(fields.body);
  const [link, setLink] = useState(!!fields.body && !local);
  const status = videoStatus(fields.body, upload);
  const sending = upload.progress !== null;
  const ready = local && upload.asset?.status === "READY" && !sending;

  return (
    <>
      <div className="studio-fields">
        <label>Título do vídeo<input value={fields.title} maxLength={90} onChange={(e) => update({ title: e.target.value })} placeholder="Ex.: Uma palavra para hoje" /></label>
      </div>
      {ready ? <video key={local} className="studio-video" controls playsInline preload="metadata" src={`/api/admin/video/${local}/preview`} aria-label="Seu vídeo" /> : null}
      <label className="studio-drop" data-tone={status.tone} aria-disabled={sending}>
        <strong>{sending ? "Enviando seu vídeo" : local ? "Trocar o vídeo" : "Escolher ou gravar vídeo"}</strong>
        <span>Até 5 minutos e 600 MB. Na vertical fica melhor.</span>
        <input className="sr-only" type="file" accept="video/mp4,video/quicktime,video/webm,video/x-msvideo" disabled={sending} onChange={(e) => { const file = e.target.files?.[0]; if (file) void upload.send(file); e.target.value = ""; }} />
      </label>
      {sending ? <progress className="studio-progress" max={100} value={upload.progress ?? 0} aria-label="Envio do vídeo" /> : null}
      {/* Só as mudanças de fase são anunciadas; a porcentagem fica na barra de progresso. */}
      <p className="studio-status" data-tone={status.tone} aria-live={sending ? "off" : "polite"}>{status.text}</p>
      <div className="studio-links">
        {upload.retry ? <button type="button" className="studio-link" onClick={upload.retry}>Tentar de novo</button> : null}
        <button type="button" className="studio-link" aria-expanded={link} disabled={sending} onClick={() => setLink((v) => !v)}>Usar um link do YouTube</button>
      </div>
      {link ? (
        <div className="studio-fields">
          <label>Link do YouTube<input type="url" maxLength={400} disabled={sending} value={local ? "" : fields.body} onChange={(e) => update({ body: e.target.value })} placeholder="https://youtu.be/…" /></label>
          {fields.body && !local && !youtubeId(fields.body) ? <p className="studio-error" role="alert">Este não parece um link válido do YouTube.</p> : null}
        </div>
      ) : null}
    </>
  );
}
