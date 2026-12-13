"use client";

import { useState, type FormEvent } from "react";

export function AdminIdentityLink() {
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    setBusy(true);
    setMessage("");
    try {
      const res = await fetch("/api/admin/auth/link", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(Object.fromEntries(new FormData(form))) });
      const body = await res.json();
      if (res.ok) form.reset();
      setMessage(res.ok ? "Vínculo confirmado. Teste a entrada pela carteirinha em uma janela anônima." : body.error?.message ?? "Não foi possível vincular.");
    } catch {
      setMessage("Não foi possível confirmar o vínculo. Tente novamente.");
    } finally {
      setBusy(false);
    }
  }
  return <details className="panel space">
    <summary>Vincular cadastro da carteirinha</summary>
    <form className="form" onSubmit={submit}>
      <label className="field">Senha atual do portal<input name="localPassword" type="password" autoComplete="current-password" maxLength={200} required /></label>
      <label className="field">E-mail da carteirinha<input name="email" type="email" autoComplete="username" maxLength={160} required /></label>
      <label className="field">Senha da carteirinha<input name="password" type="password" autoComplete="current-password" maxLength={200} required /></label>
      <button type="submit" className="btn primary" disabled={busy}>{busy ? "Vinculando…" : "Vincular cadastro"}</button>
      {message && <p role="status">{message}</p>}
    </form>
  </details>;
}
