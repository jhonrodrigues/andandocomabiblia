"use client";

import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";

export function AuthForm({ mode, next }: { mode: "login" | "register" | "inpeace"; next?: string }) {
  const router = useRouter();
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const create = mode === "register";

  async function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError("");
    setBusy(true);
    const data = Object.fromEntries(new FormData(e.currentTarget));
    try {
      const res = await fetch(create ? "/api/auth/register" : mode === "inpeace" ? "/api/auth/inpeace" : "/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(data),
      });
      if (!res.ok) {
        const body = await res.json().catch(() => null);
        setError(body?.error?.message ?? "Não foi possível continuar. Tente novamente.");
        setBusy(false);
        return;
      }
      const target = next && next.startsWith("/") && !next.startsWith("//") ? next : "/";
      router.replace(target);
      router.refresh();
    } catch {
      setError("Sem conexão com o servidor. Tente novamente.");
      setBusy(false);
    }
  }

  return (
    <form className="panel form" id="account-form" onSubmit={onSubmit} noValidate={false}>
      {create ? (
        <label className="field">
          Nome
          <input name="name" required maxLength={30} autoComplete="given-name" />
        </label>
      ) : null}
      <label className="field">
        E-mail
        <input type="email" name="email" required autoComplete="email" maxLength={160} />
      </label>
      <label className="field">
        Senha
        <input
          type="password"
          name="password"
          required
          minLength={create ? 8 : 1}
          autoComplete={create ? "new-password" : "current-password"}
        />
      </label>
      {create ? <p className="subtle space">Use ao menos 8 caracteres.</p> : null}
      {error ? (
        <p className="form-error" role="alert">
          {error}
        </p>
      ) : null}
      <button className="btn primary" type="submit" disabled={busy}>
        {busy ? "Aguarde…" : create ? "Começar" : mode === "inpeace" ? "Entrar com InPeace" : "Entrar"}
      </button>
    </form>
  );
}
