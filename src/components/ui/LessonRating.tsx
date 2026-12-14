"use client";

import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { useToast } from "@/components/shell/Toast";

export function LessonRating({ lessonId, initial }: { lessonId: string; initial: { score: number; comment: string | null } | null }) {
  const router = useRouter();
  const toast = useToast();
  const [score, setScore] = useState(initial?.score ?? 0);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!score) return setError("Escolha uma nota de 1 a 5.");
    const comment = String(new FormData(e.currentTarget).get("comment") ?? "");
    setBusy(true);
    setError("");
    const res = await fetch(`/api/ebd/lessons/${lessonId}/rating`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ score, comment }),
    }).catch(() => null);
    const data = await res?.json().catch(() => null);
    setBusy(false);
    if (!res?.ok) return setError(data?.error?.message ?? "Não foi possível enviar. Tente novamente.");
    toast("Obrigado pela avaliação.");
    router.refresh();
  }

  return (
    <form className="panel space" onSubmit={onSubmit}>
      <h2 className="heading">Como foi a aula?</h2>
      <fieldset style={{ border: 0, margin: 0, padding: 0 }}>
        <legend className="subtle">Nota para o professor</legend>
        <div className="actions" role="radiogroup">
          {[1, 2, 3, 4, 5].map((n) => (
            <label key={n} className={`btn ${score === n ? "primary" : "secondary"}`}>
              <input type="radio" name="score" value={n} checked={score === n} onChange={() => setScore(n)} className="sr-only" />
              {n}
            </label>
          ))}
        </div>
      </fieldset>
      <label className="field space">
        Comentário (opcional)
        <textarea name="comment" rows={3} maxLength={1000} defaultValue={initial?.comment ?? ""} />
      </label>
      <p className="subtle">Sua avaliação é lida pela coordenação da EBD.</p>
      <p className="subtle" role="alert">
        {error}
      </p>
      <div className="actions">
        <button className="btn primary" type="submit" disabled={busy}>
          {initial ? "Atualizar avaliação" : "Enviar avaliação"}
        </button>
      </div>
    </form>
  );
}
