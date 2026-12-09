"use client";

import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState, type FormEvent } from "react";
import jsQR from "jsqr";
import { Icon } from "@/components/ui/Icon";
import { extractCheckinToken } from "@/modules/ebd/token";

type Phase = "idle" | "starting" | "scanning" | "confirming" | "denied" | "unsupported";

export function CheckinScanner() {
  const router = useRouter();
  const videoRef = useRef<HTMLVideoElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const rafRef = useRef<number>(0);
  const busyRef = useRef(false);
  const [phase, setPhase] = useState<Phase>("idle");
  const [error, setError] = useState("");

  const stop = useCallback(() => {
    cancelAnimationFrame(rafRef.current);
    streamRef.current?.getTracks().forEach((t) => t.stop());
    streamRef.current = null;
  }, []);

  useEffect(() => stop, [stop]);

  const confirm = useCallback(
    async (token: string) => {
      if (busyRef.current) return;
      busyRef.current = true;
      stop();
      setPhase("confirming");
      setError("");
      const res = await fetch("/api/ebd/checkin", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ token }),
      }).catch(() => null);
      const data = await res?.json().catch(() => null);
      if (!res?.ok) {
        busyRef.current = false;
        setPhase("idle");
        setError(data?.error?.message ?? "Não foi possível confirmar agora. Tente novamente.");
        return;
      }
      router.replace("/ebd/confirmado");
    },
    [router, stop],
  );

  async function start() {
    setError("");
    if (!navigator.mediaDevices?.getUserMedia) {
      setPhase("unsupported");
      return;
    }
    setPhase("starting");
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: "environment" } }, audio: false });
      streamRef.current = stream;
      const video = videoRef.current!;
      video.srcObject = stream;
      await video.play();
      setPhase("scanning");
      const canvas = document.createElement("canvas");
      const ctx = canvas.getContext("2d", { willReadFrequently: true })!;
      const tick = () => {
        if (!streamRef.current) return;
        if (video.readyState === video.HAVE_ENOUGH_DATA && video.videoWidth > 0) {
          const scale = Math.min(1, 640 / video.videoWidth);
          canvas.width = Math.floor(video.videoWidth * scale);
          canvas.height = Math.floor(video.videoHeight * scale);
          ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
          const img = ctx.getImageData(0, 0, canvas.width, canvas.height);
          const code = jsQR(img.data, img.width, img.height, { inversionAttempts: "dontInvert" });
          if (code) {
            const token = extractCheckinToken(code.data);
            if (token) {
              void confirm(token);
              return;
            }
            setError("Esse QR não é de presença da EBD. Aponte para o QR exibido pela equipe na aula.");
          }
        }
        rafRef.current = requestAnimationFrame(tick);
      };
      rafRef.current = requestAnimationFrame(tick);
    } catch (e) {
      stop();
      setPhase((e as DOMException)?.name === "NotAllowedError" ? "denied" : "unsupported");
    }
  }

  function onManual(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const value = String(new FormData(e.currentTarget).get("code") ?? "");
    const token = extractCheckinToken(value);
    if (!token) {
      setError("Não reconheci esse código. Cole o link ou o código mostrado abaixo do QR.");
      return;
    }
    void confirm(token);
  }

  const active = phase === "scanning" || phase === "starting";

  return (
    <>
      <section className="panel article">
        <h2>Escaneie o QR da aula</h2>
        <p>Aponte a câmera para o QR exibido pela equipe. A presença é confirmada aqui mesmo, na sua conta.</p>
        <div className="scanner" hidden={!active}>
          <video ref={videoRef} playsInline muted aria-label="Câmera para ler o QR da aula" />
          <div className="scanner-frame" aria-hidden="true" />
        </div>
        {phase === "starting" ? <p className="status" role="status">Abrindo a câmera…</p> : null}
        {phase === "scanning" ? <p className="status" role="status">Procurando o QR…</p> : null}
        {phase === "confirming" ? <p className="status" role="status">Confirmando presença…</p> : null}
        {phase === "denied" ? (
          <p className="status error" role="alert">
            O acesso à câmera foi bloqueado. Libere a câmera para este site nas configurações do navegador ou use o código abaixo.
          </p>
        ) : null}
        {phase === "unsupported" ? (
          <p className="status error" role="alert">
            Não foi possível usar a câmera neste aparelho ou navegador (ela exige conexão segura). Use o código abaixo.
          </p>
        ) : null}
        {error ? (
          <p className="status error" role="alert">
            {error}
          </p>
        ) : null}
        <div className="actions">
          {active ? (
            <button type="button" className="btn secondary" onClick={() => { stop(); setPhase("idle"); }}>
              Parar câmera
            </button>
          ) : phase !== "confirming" ? (
            <button type="button" className="btn primary" onClick={start}>
              <Icon name="photo" />
              {phase === "idle" ? "Abrir câmera" : "Tentar de novo"}
            </button>
          ) : null}
        </div>
      </section>
      <form className="panel form space" onSubmit={onManual} id="manual-checkin">
        <h2 className="heading">Sem câmera? Use o código</h2>
        <label className="field">
          Link ou código do QR
          <input name="code" autoComplete="off" autoCapitalize="none" spellCheck={false} maxLength={300} />
        </label>
        <button className="btn secondary" type="submit" disabled={phase === "confirming"}>
          Confirmar presença
        </button>
      </form>
    </>
  );
}
