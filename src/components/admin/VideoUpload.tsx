"use client";

import { useEffect, useState } from "react";

interface Asset { id: string; status: "UPLOADING" | "QUEUED" | "PROCESSING" | "READY" | "FAILED"; error: string | null }
const MAX_BYTES = 250 * 1024 * 1024;

export function VideoUpload({ date, selected, onSelect }: { date: string; selected: string; onSelect: (ref: string) => void }) {
  const [asset, setAsset] = useState<Asset | null>(null);
  const [file, setFile] = useState<File | null>(null);
  const [upload, setUpload] = useState<number | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    const controller = new AbortController();
    fetch(`/api/admin/video?date=${encodeURIComponent(date)}`, { signal: controller.signal })
      .then((r) => r.ok ? r.json() : null).then((data) => { if (data?.asset) setAsset(data.asset); }).catch(() => undefined);
    return () => controller.abort();
  }, [date]);

  useEffect(() => {
    if (!asset || !["UPLOADING", "QUEUED", "PROCESSING"].includes(asset.status)) return;
    const controller = new AbortController();
    const timer = setInterval(() => {
      fetch(`/api/admin/video/${asset.id}`, { signal: controller.signal })
        .then((r) => r.ok ? r.json() : null).then((data) => { if (data) setAsset(data); }).catch(() => undefined);
    }, 3000);
    return () => { clearInterval(timer); controller.abort(); };
  }, [asset]);

  function send() {
    if (!file) { setError("Selecione um vídeo primeiro."); return; }
    if (file.size > MAX_BYTES) { setError("O vídeo deve ter no máximo 250 MB."); return; }
    setError("");
    setUpload(0);
    const xhr = new XMLHttpRequest();
    xhr.open("POST", `/api/admin/video/upload?date=${encodeURIComponent(date)}`);
    xhr.setRequestHeader("Content-Type", "application/octet-stream");
    xhr.upload.onprogress = (event) => { if (event.lengthComputable) setUpload(Math.min(100, Math.round(event.loaded / event.total * 100))); };
    xhr.onerror = () => { setUpload(null); setError("Não foi possível enviar o vídeo. Verifique sua conexão e tente novamente."); };
    xhr.onload = () => {
      setUpload(null);
      let data: { id?: string; status?: Asset["status"]; error?: { message?: string } } = {};
      try { data = JSON.parse(xhr.responseText); } catch { /* erro genérico */ }
      if (xhr.status < 200 || xhr.status >= 300 || !data.id || !data.status) {
        setError(data.error?.message ?? "Não foi possível enviar o vídeo. Tente novamente.");
        return;
      }
      setAsset({ id: data.id, status: data.status, error: null });
    };
    xhr.send(file);
  }

  return (
    <div className="video-upload space">
      <label className="field">Enviar vídeo do servidor
        <input type="file" accept="video/mp4,video/quicktime,video/webm,video/x-msvideo" onChange={(e) => { setFile(e.target.files?.[0] ?? null); setError(""); }} />
      </label>
      <p className="subtle">Até 2 minutos e 250 MB. Formatos MP4, MOV, WebM ou AVI. Recomendado: vídeo vertical.</p>
      <button type="button" className="btn secondary" onClick={send} disabled={upload !== null || asset?.status === "UPLOADING" || asset?.status === "QUEUED" || asset?.status === "PROCESSING"}>Enviar vídeo</button>
      {upload !== null ? <p className="status" role="status">Enviando vídeo: {upload}%</p> : null}
      {asset?.status === "UPLOADING" && upload === null ? <p className="status" role="status">Um envio para esta data ainda está em andamento. Aguarde.</p> : null}
      {asset?.status === "QUEUED" ? <p className="status" role="status">Vídeo recebido. Aguardando conversão…</p> : null}
      {asset?.status === "PROCESSING" ? <p className="status" role="status">Convertendo vídeo. Você pode voltar a esta página depois.</p> : null}
      {asset?.status === "FAILED" ? <p className="status error" role="alert">{asset.error ?? "Falha ao converter o vídeo."} Selecione um arquivo e envie novamente.</p> : null}
      {asset?.status === "READY" ? (
        <div className="space">
          <p className="status" role="status">Vídeo convertido e pronto para prévia.</p>
          <video controls playsInline preload="metadata" src={`/api/admin/video/${asset.id}/preview`} className="admin-video-preview">Seu navegador não suporta vídeo.</video>
          <button type="button" className="btn secondary" onClick={() => onSelect(`local:${asset.id}`)}>{selected === `local:${asset.id}` ? "Vídeo selecionado" : "Usar este vídeo"}</button>
        </div>
      ) : null}
      {error ? <p className="status error" role="alert">{error}</p> : null}
    </div>
  );
}
