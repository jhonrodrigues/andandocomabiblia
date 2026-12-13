"use client";

import { useState, type FormEvent } from "react";
import type { ebdCheckinStatus } from "@/modules/ebd/checkin-settings";

type Status = Awaited<ReturnType<typeof ebdCheckinStatus>>;

export function EbdCheckinSettings({ initial, canManage }: { initial: Status; canManage: boolean }) {
  const [status, setStatus] = useState(initial);
  const [mode, setMode] = useState(initial.mode);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setError("");
    try {
      const response = await fetch("/api/admin/ebd/settings", {
        method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ mode }),
      });
      const data = await response.json();
      if (response.ok) setStatus(data);
      else setError(data?.error?.message ?? "Não foi possível salvar a disponibilidade.");
    } catch {
      setError("Não foi possível salvar a disponibilidade. Tente novamente.");
    } finally {
      setBusy(false);
    }
  }

  return <section className="panel space" aria-labelledby="ebd-checkin-settings">
    <h2 className="heading" id="ebd-checkin-settings">Disponibilidade do check-in</h2>
    <p role="status">{status.message}</p>
    {canManage && <form className="form" onSubmit={save}>
      <label className="field">Modo do check-in
        <select value={mode} disabled={busy} onChange={(event) => setMode(event.target.value as Status["mode"])}>
          <option value="scheduled">Agendado · 3 de janeiro de 2027</option>
          <option value="enabled">Ativado agora</option>
          <option value="disabled">Desativado</option>
        </select>
      </label>
      <button type="submit" className="btn primary" disabled={busy || status.mode === mode}>{busy ? "Salvando…" : "Salvar disponibilidade"}</button>
      {error && <p role="alert" className="status">{error}</p>}
    </form>}
  </section>;
}
