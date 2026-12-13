"use client";

import { useCallback, useEffect, useRef, useState, type FormEvent } from "react";
import { useToast } from "@/components/shell/Toast";
import { InstallSteps } from "@/components/ui/InstallSteps";
import { platform } from "@/lib/install";
import { pushSupported, subscribeDevice } from "@/lib/push-client";

const SEEN = { install: "acb_install_prompt", push: "acb_push_prompt" };

/** Primeiro acesso: convida a instalar o app e depois a ativar as notificações, uma vez por aparelho. */
export function AppPrompt() {
  const toast = useToast();
  const ref = useRef<HTMLDialogElement>(null);
  const [mode, setMode] = useState<"install" | "push" | null>(null);
  const [time, setTime] = useState("07:00");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  /** Mostra o convite de notificações, se ainda fizer sentido; senão fecha. */
  const offerPush = useCallback(async () => {
    const wanted = !localStorage.getItem(SEEN.push) && pushSupported() && Notification.permission === "default";
    const pref = wanted ? await fetch("/api/push/preferences").then((r) => (r.ok ? r.json() : null)).catch(() => null) : null;
    if (!pref?.configured) return ref.current?.close();
    setTime(pref.time);
    setMode("push");
  }, []);

  useEffect(() => {
    const where = platform();
    if (where !== "installed" && where !== "desktop" && !localStorage.getItem(SEEN.install)) {
      // Decidido só no navegador, depois da montagem.
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setMode("install");
    } else void offerPush();
    const installed = () => {
      localStorage.setItem(SEEN.install, "1");
      void offerPush();
    };
    window.addEventListener("appinstalled", installed);
    return () => window.removeEventListener("appinstalled", installed);
  }, [offerPush]);

  useEffect(() => {
    if (mode && !ref.current?.open) ref.current?.showModal();
  }, [mode]);

  function skipInstall() {
    localStorage.setItem(SEEN.install, "1");
    void offerPush();
  }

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
    <dialog ref={ref} className="note-dialog" aria-labelledby="app-prompt-title" onClose={() => { localStorage.setItem(SEEN[mode], "1"); setMode(null); }}>
      {mode === "install" ? (
        <div className="form">
          <h2 className="heading" id="app-prompt-title">Instale o app</h2>
          <InstallSteps />
          <div className="actions">
            <button className="btn secondary" type="button" onClick={skipInstall}>Agora não</button>
          </div>
        </div>
      ) : (
        <form className="form" onSubmit={onSubmit}>
          <h2 className="heading" id="app-prompt-title">Ative as notificações</h2>
          <p>Receba o lembrete diário de leitura e os avisos da igreja.</p>
          <label className="field">
            Horário do lembrete (Brasília)
            <input type="time" required value={time} onChange={(e) => setTime(e.target.value)} />
          </label>
          {error ? <p className="form-error" role="alert">{error}</p> : null}
          <div className="actions">
            <button className="btn primary" type="submit" disabled={busy}>Ativar</button>
            <button className="btn secondary" type="button" onClick={() => ref.current?.close()}>Agora não</button>
          </div>
        </form>
      )}
    </dialog>
  );
}
