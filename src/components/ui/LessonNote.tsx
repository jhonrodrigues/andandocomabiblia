"use client";

import { useState, type FormEvent } from "react";
import { useToast } from "@/components/shell/Toast";

export function LessonNote({ lessonId, initial }: { lessonId: string; initial: string }) {
  const toast = useToast();
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const body = String(new FormData(e.currentTarget).get("body") ?? "");
    setBusy(true);
    setError("");
    const res = await fetch(`/api/ebd/lessons/${lessonId}/note`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ body }),
    }).catch(() => null);
    const data = await res?.json().catch(() => null);
    setBusy(false);
    if (!res?.ok) return setError(data?.error?.message ?? "Não foi possível salvar. Tente novamente.");
    toast(body.trim() ? "Anotação salva." : "Anotação apagada.");
  }

  return (
    <form className="panel space" onSubmit={onSubmit}>
      <h2 className="heading" id={`nota-${lessonId}`}>
        Minhas anotações
      </h2>
      <p className="subtle" id={`nota-dica-${lessonId}`}>
        Só você vê o que escrever aqui.
      </p>
      <textarea
        className="field"
        name="body"
        rows={6}
        maxLength={5000}
        defaultValue={initial}
        aria-labelledby={`nota-${lessonId}`}
        aria-describedby={`nota-dica-${lessonId}`}
        style={{ width: "100%" }}
      />
      <p className="subtle" role="alert">
        {error}
      </p>
      <div className="actions">
        <button className="btn secondary" type="submit" disabled={busy}>
          Salvar anotação
        </button>
      </div>
    </form>
  );
}
