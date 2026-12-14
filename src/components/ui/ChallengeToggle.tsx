"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { useToast } from "@/components/shell/Toast";

export function ChallengeToggle({ lessonId, done }: { lessonId: string; done: boolean }) {
  const router = useRouter();
  const toast = useToast();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function toggle() {
    setBusy(true);
    setError("");
    const res = await fetch(`/api/ebd/lessons/${lessonId}/challenge`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ done: !done }),
    }).catch(() => null);
    setBusy(false);
    if (!res?.ok) return setError("Não foi possível salvar. Tente novamente.");
    toast(done ? "Desafio desmarcado." : "Desafio cumprido!");
    router.refresh();
  }

  return (
    <div className="actions">
      <button className={`btn ${done ? "secondary" : "primary"}`} type="button" aria-pressed={done} disabled={busy} onClick={toggle}>
        {done ? "Desafio cumprido ✓" : "Cumpri o desafio"}
      </button>
      <p className="subtle" role="alert">
        {error}
      </p>
    </div>
  );
}
