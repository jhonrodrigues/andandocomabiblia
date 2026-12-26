"use client";

import { useCallback, useEffect, useRef, useState, type FormEvent } from "react";
import { useToast } from "@/components/shell/Toast";
import { InstallSteps } from "@/components/ui/InstallSteps";
import { platform } from "@/lib/install";
import { storeLink } from "@/lib/store-link";
import { pushSupported, subscribeDevice } from "@/lib/push-client";

const SEEN = { native: "acb_native_prompt", install: "acb_install_prompt", push: "acb_push_prompt" };

/** Primeiro acesso: convida a baixar o app nativo (ou instalar o webapp, onde não há app na loja) e depois a ativar as notificações, uma vez por aparelho. */
export function AppPrompt() {
  const toast = useToast();
  const ref = useRef<HTMLDialogElement>(null);
  const [mode, setMode] = useState<"native" | "install" | "push" | null>(null);
  const [link, setLink] = useState<string | null>(null);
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
    const store = storeLink(where, navigator.userAgent);
    if (store && !localStorage.getItem(SEEN.native)) {
      // Decidido só no navegador, depois da montagem.
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setLink(store);
      setMode("native");
    } else if (!store && where !== "installed" && where !== "desktop" && !localStorage.getItem(SEEN.install)) {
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

  function skip(seen: "native" | "install") {
    localStorage.setItem(SEEN[seen], "1");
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
      {mode === "native" && link ? (
        <div className="form">
          <h2 className="heading" id="app-prompt-title">{link.includes("apple.com") ? "O app para iPhone chegou!" : "O app para Android chegou!"}</h2>
          <p>Baixe na loja e continue sua caminhada.</p>
          <div className="actions">
            <a className="btn primary" href={link} onClick={() => ref.current?.close()}>Abrir no aplicativo</a>
            <button className="btn secondary" type="button" onClick={() => skip("native")}>Agora não</button>
          </div>
        </div>
      ) : mode === "install" ? (
        <div className="form">
          <h2 className="heading" id="app-prompt-title">Instale o app</h2>
          <InstallSteps />
          <div className="actions">
            <button className="btn secondary" type="button" onClick={() => skip("install")}>Agora não</button>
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
