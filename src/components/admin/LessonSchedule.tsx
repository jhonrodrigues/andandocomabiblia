"use client";

import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { useToast } from "@/components/shell/Toast";

export interface ScheduleValues {
  date: string;
  slot: "MORNING" | "EVENING";
  teacherId: string;
  title: string;
}

/** Formulário de escala: cria uma aula (POST) ou altera a escala de uma existente (PATCH). */
export function LessonSchedule({ teachers, initial, lessonId }: { teachers: { id: string; name: string }[]; initial: ScheduleValues; lessonId?: string }) {
  const router = useRouter();
  const toast = useToast();
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const body = Object.fromEntries(new FormData(e.currentTarget));
    setBusy(true);
    setError("");
    const res = await fetch(lessonId ? `/api/admin/ebd/lessons/${lessonId}` : "/api/admin/ebd/lessons", {
      method: lessonId ? "PATCH" : "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    }).catch(() => null);
    const data = await res?.json().catch(() => null);
    setBusy(false);
    if (!res?.ok) return setError(data?.error?.message ?? "Não foi possível salvar a escala.");
    toast(lessonId ? "Escala atualizada." : "Aula agendada.");
    if (lessonId) router.refresh();
    else router.push(`/aulas/${data.id}`);
  }

  if (!teachers.length) return <p className="subtle">Cadastre ao menos uma pessoa com o perfil Professor em Acessos.</p>;
  return (
    <form className="admin-form" onSubmit={onSubmit}>
      <label className="field">
        Tema da aula
        <input name="title" required maxLength={120} defaultValue={initial.title} />
      </label>
      <label className="field">
        Domingo
        <input name="date" type="date" required defaultValue={initial.date} />
      </label>
      <label className="field">
        Horário
        <select name="slot" defaultValue={initial.slot}>
          <option value="MORNING">9h às 9h50</option>
          <option value="EVENING">17h às 17h50</option>
        </select>
      </label>
      <label className="field">
        Professor
        <select name="teacherId" required defaultValue={initial.teacherId}>
          <option value="" disabled>
            Escolha
          </option>
          {teachers.map((t) => (
            <option key={t.id} value={t.id}>
              {t.name}
            </option>
          ))}
        </select>
      </label>
      <p className="subtle" role="alert">
        {error}
      </p>
      <div className="actions">
        <button className="btn primary" type="submit" disabled={busy}>
          {lessonId ? "Salvar escala" : "Agendar aula"}
        </button>
      </div>
    </form>
  );
}
