"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import { useToast } from "@/components/shell/Toast";
import { pushSupported, subscribeDevice } from "@/lib/push-client";

const SEEN = "acb_push_prompt";

/** Convite para ativar as notificações, mostrado uma vez por aparelho. */
export function PushPrompt() {
  const toast = useToast();
  const ref = useRef<HTMLDialogElement>(null);
  const [mode, setMode] = useState<"ask" | "install" | null>(null);
  const [time, setTime] = useState("07:00");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (localStorage.getItem(SEEN)) return;
    // No iPhone o push só existe com o app aberto pela Tela de Início.
    const needsInstall = !pushSupported() && /iPhone|iPad|iPod/.test(navigator.userAgent) && !window.matchMedia("(display-mode: standalone)").matches;
    if (!needsInstall && (!pushSupported() || Notification.permission !== "default")) return;
    void fetch("/api/push/preferences")
      .then((r) => (r.ok ? r.json() : null))
      .then((pref) => {
        if (!pref?.configured) return;
        setTime(pref.time);
        setMode(needsInstall ? "install" : "ask");
      })
      .catch(() => {});
  }, []);

  useEffect(() => {
    if (mode) ref.current?.showModal();
  }, [mode]);

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError("");
    try {
      await subscribeDevice();
      const res = await fetch("/api/push/preferences", { method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ enabled: true, time }) }).catch(() => null);
      if (!res?.ok) throw new Error("Não foi possível salvar a preferência.");
      toast("Notificações ativadas.");
      ref.current?.close();
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusy(false);
    }
  }

  if (!mode) return null;
  return (
    <dialog ref={ref} className="note-dialog" aria-labelledby="push-prompt-title" onClose={() => localStorage.setItem(SEEN, "1")}>
      <form className="form" onSubmit={onSubmit}>
        <h2 className="heading" id="push-prompt-title">Ative as notificações</h2>
        {mode === "ask" ? (
          <>
            <p>Receba o lembrete diário de leitura e os avisos da igreja.</p>
            <label className="field">
              Horário do lembrete (Brasília)
              <input type="time" required value={time} onChange={(e) => setTime(e.target.value)} />
            </label>
          </>
        ) : (
          <p>No iPhone, toque em Compartilhar e depois em “Adicionar à Tela de Início”. Abra o app pelo novo ícone para ativar os avisos.</p>
        )}
        {error ? <p className="form-error" role="alert">{error}</p> : null}
        <div className="actions">
          {mode === "ask" ? <button className="btn primary" type="submit" disabled={busy}>Ativar</button> : null}
          <button className="btn secondary" type="button" onClick={() => ref.current?.close()}>{mode === "ask" ? "Agora não" : "Entendi"}</button>
        </div>
      </form>
    </dialog>
  );
}
