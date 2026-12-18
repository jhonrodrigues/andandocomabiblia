"use client";

import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";

export function DeleteAccountForm() {
  const router = useRouter();
  const [confirm, setConfirm] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setBusy(true);
    setError("");
    const res = await fetch("/api/me", { method: "DELETE", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ confirm }) }).catch(() => null);
    if (res?.ok) {
      router.replace("/boas-vindas");
      router.refresh();
      return;
    }
    const data = await res?.json().catch(() => null);
    setBusy(false);
    setError(data?.error?.message ?? "Não foi possível excluir a conta. Tente novamente.");
  }

  return (
    <form className="panel form space" onSubmit={onSubmit}>
      <label className="field">
        Para confirmar, digite EXCLUIR
        <input value={confirm} onChange={(e) => setConfirm(e.target.value.toUpperCase())} autoComplete="off" autoCapitalize="characters" required />
      </label>
      {error ? (
        <p className="form-error" role="alert">
          {error}
        </p>
      ) : null}
      <button className="btn primary" type="submit" disabled={busy || confirm !== "EXCLUIR"}>
        {busy ? "Excluindo…" : "Excluir minha conta"}
      </button>
    </form>
  );
}
