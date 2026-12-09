"use client";

import { useState, type FormEvent } from "react";
import { useToast } from "@/components/shell/Toast";

export function PasswordForm() {
  const toast = useToast();
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = e.currentTarget;
    const d = Object.fromEntries(new FormData(form)) as Record<string, string>;
    setBusy(true);
    setError("");
    const res = await fetch("/api/me/password", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ current: d.current, next: d.next }),
    }).catch(() => null);
    setBusy(false);
    if (!res?.ok) {
      const body = await res?.json().catch(() => null);
      setError(body?.error?.message ?? "Não foi possível trocar a senha. Tente novamente.");
      return;
    }
    form.reset();
    toast("Senha atualizada. Outros aparelhos foram desconectados.");
  }

  return (
    <form id="password-form" className="panel form" onSubmit={onSubmit}>
      <h2 className="heading">Trocar senha</h2>
      <label className="field">
        Senha atual
        <input type="password" name="current" required autoComplete="current-password" />
      </label>
      <label className="field">
        Nova senha
        <input type="password" name="next" required minLength={8} autoComplete="new-password" />
      </label>
      {error ? (
        <p className="form-error" role="alert">
          {error}
        </p>
      ) : null}
      <button className="btn primary" type="submit" disabled={busy}>
        Salvar nova senha
      </button>
    </form>
  );
}
