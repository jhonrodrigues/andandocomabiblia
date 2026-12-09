"use client";

import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { useToast } from "@/components/shell/Toast";

export function CommunityAdmin({ initial }: { initial: { title: string; url: string; description: string } }) {
  const router = useRouter();
  const toast = useToast();
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const d = Object.fromEntries(new FormData(e.currentTarget));
    setBusy(true);
    setError("");
    const res = await fetch("/api/admin/community", { method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify(d) }).catch(() => null);
    const data = await res?.json().catch(() => null);
    setBusy(false);
    if (!res?.ok) {
      setError(data?.error?.message ?? "Não foi possível salvar.");
      return;
    }
    toast("Comunidade atualizada.");
    router.refresh();
  }

  return (
    <form id="community-admin-form" className="panel admin-form" onSubmit={onSubmit}>
      <h2 className="heading">Comunidade no WhatsApp</h2>
      <label className="field">
        Título
        <input name="title" required maxLength={90} defaultValue={initial.title} />
      </label>
      <label className="field">
        Link de convite
        <input name="url" type="url" maxLength={400} placeholder="https://chat.whatsapp.com/..." defaultValue={initial.url} />
      </label>
      <label className="field">
        Texto de apoio
        <textarea name="description" required maxLength={350} defaultValue={initial.description} />
      </label>
      <p className="subtle space" role="alert">
        {error}
      </p>
      <div className="actions">
        <button className="btn primary" type="submit" disabled={busy}>
          Salvar link
        </button>
      </div>
    </form>
  );
}
