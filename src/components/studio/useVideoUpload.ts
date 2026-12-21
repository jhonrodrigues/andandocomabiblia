"use client";

import { useEffect, useRef, useState } from "react";
import { MAX_VIDEO_BYTES, MAX_VIDEO_SECONDS } from "@/modules/video/contracts";

export interface VideoAsset { id: string; status: "UPLOADING" | "QUEUED" | "PROCESSING" | "READY" | "FAILED"; error: string | null }

/** Duração lida no navegador, para recusar antes do envio. Null quando o formato não abre aqui: o servidor decide. */
function readDuration(file: File): Promise<number | null> {
  return new Promise((resolve) => {
    const url = URL.createObjectURL(file);
    const el = document.createElement("video");
    const done = (value: number | null) => { clearTimeout(timer); URL.revokeObjectURL(url); resolve(value); };
    const timer = setTimeout(() => done(null), 4000);
    el.preload = "metadata";
    el.onloadedmetadata = () => done(Number.isFinite(el.duration) ? el.duration : null);
    el.onerror = () => done(null);
    el.src = url;
  });
}

/** Envio e preparo do vídeo. Vive fora da etapa para continuar enquanto a pessoa escreve. */
export function useVideoUpload(date: string, initial: VideoAsset | null, onReceived: (id: string) => void) {
  const [asset, setAsset] = useState(initial);
  const [progress, setProgress] = useState<number | null>(null);
  const [error, setError] = useState("");
  const [lastFile, setLastFile] = useState<File | null>(null);
  const uploading = useRef(false);

  useEffect(() => {
    if (!asset || asset.status === "READY" || asset.status === "FAILED") return;
    const controller = new AbortController();
    const timer = setInterval(() => {
      fetch(`/api/admin/video/${asset.id}`, { signal: controller.signal })
        .then((r) => (r.ok ? r.json() : null))
        .then((data) => { if (data) setAsset({ id: data.id, status: data.status, error: data.error }); })
        .catch(() => undefined);
    }, 3000);
    return () => { clearInterval(timer); controller.abort(); };
  }, [asset]);

  async function send(file: File) {
    if (uploading.current) return;
    uploading.current = true;
    const stop = (message: string) => { uploading.current = false; setProgress(null); setError(message); };
    setLastFile(null);
    setError("");
    if (file.size > MAX_VIDEO_BYTES) return stop("Este vídeo passa de 600 MB. Escolha um arquivo menor.");
    setProgress(0);
    const duration = await readDuration(file);
    if (duration && duration > MAX_VIDEO_SECONDS + 0.5) return stop("Este vídeo passa de 5 minutos. Corte e envie de novo.");
    const fail = (message: string) => { setLastFile(file); stop(message); };
    const xhr = new XMLHttpRequest();
    xhr.open("POST", `/api/admin/video/upload?date=${encodeURIComponent(date)}`);
    xhr.setRequestHeader("Content-Type", "application/octet-stream");
    xhr.upload.onprogress = (e) => { if (e.lengthComputable) setProgress(Math.min(100, Math.round((e.loaded / e.total) * 100))); };
    xhr.onerror = () => fail("O envio parou. Verifique sua conexão.");
    xhr.onload = () => {
      let data: { id?: string; status?: VideoAsset["status"]; error?: { message?: string } } = {};
      try { data = JSON.parse(xhr.responseText); } catch { /* erro genérico abaixo */ }
      if (xhr.status >= 300 || !data.id || !data.status) return fail(data.error?.message ?? "Não foi possível enviar o vídeo.");
      uploading.current = false;
      setProgress(null);
      setAsset({ id: data.id, status: data.status, error: null });
      onReceived(data.id);
    };
    xhr.send(file);
  }

  return { asset, progress, error, send, retry: lastFile ? () => void send(lastFile) : null, isUploading: () => uploading.current };
}

export type VideoUploadState = ReturnType<typeof useVideoUpload>;
