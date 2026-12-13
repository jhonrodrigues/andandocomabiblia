"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { useState, type FormEvent } from "react";

export function AdminLoginForm({ exclusive = false }: { exclusive?: boolean }) {
  const router = useRouter();
  const params = useSearchParams();
  const [error, setError] = useState(params.get("erro") === "sem-acesso" ? "Esta conta não tem acesso ao portal da equipe." : "");
  const [busy, setBusy] = useState(false);

  async function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError("");
    setBusy(true);
    const data = Object.fromEntries(new FormData(e.currentTarget));
    const res = await fetch("/api/admin/auth/login", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ...data, method: exclusive ? "inpeace" : data.method }),
    }).catch(() => null);
    const body = await res?.json().catch(() => null);
    setBusy(false);
    if (!res?.ok) {
      setError(body?.error?.message ?? "Não foi possível entrar no portal.");
      return;
    }
    const next = params.get("next") ?? "/";
    router.replace(next.startsWith("/") && !next.startsWith("//") ? next : "/");
    router.refresh();
  }

  return (
    <form className="panel form admin-login-form" onSubmit={onSubmit}>
      <span className="label">Portal da equipe</span>
      <h1>Entrar</h1>
      <p className="subtle">{exclusive ? "Use o e-mail e a senha do cadastro da carteirinha." : "Use a conta do portal ou o cadastro da carteirinha já vinculado."}</p>
      {!exclusive && <label className="field">Tipo de acesso
        <select name="method" defaultValue="local"><option value="local">Conta do portal</option><option value="inpeace">Cadastro da carteirinha</option></select>
      </label>}
      <label className="field">
        E-mail
        <input type="email" name="email" autoComplete="username" required maxLength={160} />
      </label>
      <label className="field">
        Senha
        <input type="password" name="password" autoComplete="current-password" required maxLength={200} />
      </label>
      {error ? <p className="form-error" role="alert">{error}</p> : null}
      <button type="submit" className="btn primary" disabled={busy}>{busy ? "Aguarde…" : "Entrar no portal"}</button>
    </form>
  );
}
