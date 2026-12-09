"use client";

import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { useToast } from "@/components/shell/Toast";

export function ProfileForm({ name }: { name: string }) {
  const router = useRouter();
  const toast = useToast();
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setBusy(true);
    setError("");
    const value = String(new FormData(e.currentTarget).get("name") ?? "");
    const res = await fetch("/api/me", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name: value }),
    }).catch(() => null);
    setBusy(false);
    if (!res?.ok) {
      setError("Não foi possível atualizar o perfil. Tente novamente.");
      return;
    }
    toast("Perfil atualizado.");
    router.refresh();
  }

  return (
    <form id="profile-form" className="panel form" onSubmit={onSubmit}>
      <h2 className="heading">Seu nome</h2>
      <label className="field">
        Como quer ser chamado?
        <input name="name" required maxLength={30} defaultValue={name} />
      </label>
      {error ? (
        <p className="form-error" role="alert">
          {error}
        </p>
      ) : null}
      <button className="btn primary" type="submit" disabled={busy}>
        Salvar perfil
      </button>
    </form>
  );
}
