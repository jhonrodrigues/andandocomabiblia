"use client";

import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { useToast } from "@/components/shell/Toast";

type Status = "DRAFT" | "IN_REVIEW" | "PUBLISHED";

export interface EditorMaterial {
  id: string;
  kind: "FILE" | "LINK";
  label: string;
  url: string | null;
  fileName: string | null;
}

export interface EditorLesson {
  id: string;
  status: Status;
  title: string;
  baseText: string | null;
  summary: string | null;
  questions: string[];
  keyVerses: string[];
  challenge: string | null;
  memoryVerse: string | null;
  reviewNote: string | null;
  publishAt: string | null; // publicação agendada no futuro
  materials: EditorMaterial[];
}

export interface EditorAccess {
  isTeacher: boolean;
  canEdit: boolean;
  canReview: boolean;
  canSchedule: boolean;
}

async function call(url: string, method: string, body?: unknown) {
  const res = await fetch(url, {
    method,
    headers: body === undefined ? undefined : { "Content-Type": "application/json" },
    body: body === undefined ? undefined : JSON.stringify(body),
  }).catch(() => null);
  const data = await res?.json().catch(() => null);
  if (!res?.ok) throw new Error(data?.error?.message ?? "Não foi possível concluir. Tente novamente.");
  return data;
}

export function LessonEditor({ lesson, access, accept }: { lesson: EditorLesson; access: EditorAccess; accept: string }) {
  const router = useRouter();
  const toast = useToast();
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [returning, setReturning] = useState(false);
  const [publishAt, setPublishAt] = useState("");
  const base = `/api/admin/ebd/lessons/${lesson.id}`;

  async function run(action: () => Promise<unknown>, done: string, after?: () => void) {
    setBusy(true);
    setError("");
    try {
      await action();
      toast(done);
      if (after) after();
      else router.refresh();
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }

  function saveContent(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    const body = {
      title: String(f.get("title")),
      baseText: String(f.get("baseText")),
      summary: String(f.get("summary")),
      questions: String(f.get("questions")).split("\n").map((q) => q.trim()).filter(Boolean),
      keyVerses: String(f.get("keyVerses")).split("\n").map((q) => q.trim()).filter(Boolean),
      challenge: String(f.get("challenge")),
      memoryVerse: String(f.get("memoryVerse")),
    };
    run(() => call(base, "PUT", body), "Aula salva.");
  }

  function addLink(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = e.currentTarget;
    const f = new FormData(form);
    run(() => call(`${base}/materials`, "POST", { label: f.get("label"), url: f.get("url") }), "Link adicionado.", () => {
      form.reset();
      router.refresh();
    });
  }

  function upload(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = e.currentTarget;
    const file = (form.elements.namedItem("file") as HTMLInputElement).files?.[0];
    if (!file) return setError("Selecione um arquivo.");
    if (file.size > 25 * 1024 * 1024) return setError("O arquivo deve ter no máximo 25 MB.");
    const q = new URLSearchParams({ lesson: lesson.id, name: file.name });
    run(async () => {
      const res = await fetch(`/api/admin/ebd/materials/upload?${q}`, { method: "POST", body: file }).catch(() => null);
      const data = await res?.json().catch(() => null);
      if (!res?.ok) throw new Error(data?.error?.message ?? "Não foi possível enviar o arquivo.");
    }, "Arquivo enviado.", () => {
      form.reset();
      router.refresh();
    });
  }

  function sendBack(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const note = String(new FormData(e.currentTarget).get("note"));
    run(() => call(`${base}/return`, "POST", { note }), "Aula devolvida ao professor.", () => {
      setReturning(false);
      router.refresh();
    });
  }

  const ro = !access.canEdit;
  return (
    <>
      {lesson.reviewNote && lesson.status === "DRAFT" ? (
        <section className="panel space" role="note">
          <h2 className="heading">Ajustes pedidos pela equipe EBD</h2>
          <p>{lesson.reviewNote}</p>
        </section>
      ) : null}

      <form className="panel admin-form space" onSubmit={saveContent}>
        <h2 className="heading">Conteúdo da aula</h2>
        <fieldset disabled={ro || busy} style={{ border: 0, margin: 0, padding: 0 }}>
          <label className="field">
            Tema
            <input name="title" required maxLength={120} defaultValue={lesson.title} />
          </label>
          <label className="field">
            Texto-base
            <input name="baseText" maxLength={120} placeholder="Ex.: Romanos 8.1-17" defaultValue={lesson.baseText ?? ""} />
          </label>
          <label className="field">
            Esboço
            <textarea name="summary" rows={10} maxLength={8000} defaultValue={lesson.summary ?? ""} />
          </label>
          <label className="field">
            Versículos-chave (um por linha, até 10, ex.: Romanos 8.28)
            <textarea name="keyVerses" rows={4} defaultValue={lesson.keyVerses.join("\n")} />
          </label>
          <label className="field">
            Perguntas para discussão (uma por linha, até 10)
            <textarea name="questions" rows={5} defaultValue={lesson.questions.join("\n")} />
          </label>
          <label className="field">
            Versículo para memorizar
            <textarea name="memoryVerse" rows={2} maxLength={400} defaultValue={lesson.memoryVerse ?? ""} />
          </label>
          <label className="field">
            Desafio prático da semana
            <textarea name="challenge" rows={3} maxLength={1000} defaultValue={lesson.challenge ?? ""} />
          </label>
        </fieldset>
        {ro ? null : (
          <div className="actions">
            <button className="btn primary" type="submit" disabled={busy}>
              Salvar
            </button>
          </div>
        )}
      </form>

      <section className="panel space">
        <h2 className="heading">Materiais</h2>
        {lesson.materials.length ? (
          <ul className="admin-list">
            {lesson.materials.map((m, i) => (
              <li key={m.id}>
                <div>
                  <b>{m.label}</b>
                  <small>{m.kind === "FILE" ? m.fileName : m.url}</small>
                </div>
                <div className="actions">
                  <a className="btn secondary" href={m.kind === "FILE" ? `/api/admin/ebd/materials/${m.id}` : m.url!} target="_blank" rel="noopener noreferrer">
                    Abrir
                  </a>
                  {ro ? null : (
                    <>
                      <button className="btn secondary" type="button" disabled={busy || i === 0} aria-label={`Mover ${m.label} para cima`} onClick={() => run(() => call(`/api/admin/ebd/materials/${m.id}`, "PATCH", { direction: "up" }), "Ordem atualizada.")}>
                        ↑
                      </button>
                      <button className="btn secondary" type="button" disabled={busy || i === lesson.materials.length - 1} aria-label={`Mover ${m.label} para baixo`} onClick={() => run(() => call(`/api/admin/ebd/materials/${m.id}`, "PATCH", { direction: "down" }), "Ordem atualizada.")}>
                        ↓
                      </button>
                    </>
                  )}
                  {ro ? null : (
                    <button className="btn secondary" type="button" disabled={busy} aria-label={`Remover ${m.label}`} onClick={() => run(() => call(`/api/admin/ebd/materials/${m.id}`, "DELETE"), "Material removido.")}>
                      Remover
                    </button>
                  )}
                </div>
              </li>
            ))}
          </ul>
        ) : (
          <p className="empty">Nenhum material ainda.</p>
        )}
        {ro ? null : (
          <div className="admin-grid space">
            <form className="admin-form" onSubmit={upload}>
              <label className="field">
                Arquivo (PDF, PowerPoint, Word, PNG ou JPEG · até 25 MB)
                <input name="file" type="file" accept={accept} required />
              </label>
              <div className="actions">
                <button className="btn secondary" type="submit" disabled={busy}>
                  Enviar arquivo
                </button>
              </div>
            </form>
            <form className="admin-form" onSubmit={addLink}>
              <label className="field">
                Nome do link
                <input name="label" required maxLength={120} placeholder="Ex.: Vídeo de introdução" />
              </label>
              <label className="field">
                Endereço (https)
                <input name="url" type="url" required maxLength={500} pattern="https://.*" />
              </label>
              <div className="actions">
                <button className="btn secondary" type="submit" disabled={busy}>
                  Adicionar link
                </button>
              </div>
            </form>
          </div>
        )}
      </section>

      <section className="panel space">
        <h2 className="heading">Situação</h2>
        <p className="subtle" role="alert">
          {error}
        </p>
        <div className="actions">
          {access.isTeacher && lesson.status === "DRAFT" ? (
            <button className="btn primary" type="button" disabled={busy} onClick={() => run(() => call(`${base}/submit`, "POST"), "Aula enviada para revisão.")}>
              Enviar para revisão
            </button>
          ) : null}
          {access.isTeacher && lesson.status === "IN_REVIEW" ? (
            <button className="btn secondary" type="button" disabled={busy} onClick={() => run(() => call(`${base}/withdraw`, "POST"), "Aula voltou para rascunho.")}>
              Retirar da revisão
            </button>
          ) : null}
          {access.canReview && lesson.status === "IN_REVIEW" ? (
            <button className="btn primary" type="button" disabled={busy} onClick={() => run(() => call(`${base}/approve`, "POST", publishAt ? { publishAt } : {}), publishAt ? "Aula aprovada e agendada." : "Aula aprovada e publicada.")}>
              {publishAt ? "Aprovar e agendar" : "Aprovar e publicar"}
            </button>
          ) : null}
          {access.canReview && lesson.status !== "DRAFT" && !returning ? (
            <button className="btn secondary" type="button" disabled={busy} onClick={() => setReturning(true)}>
              Devolver ao professor
            </button>
          ) : null}
          {access.canSchedule && lesson.status !== "PUBLISHED" ? (
            <button
              className="btn secondary"
              type="button"
              disabled={busy}
              onClick={() => {
                if (confirm("Excluir esta aula e os materiais enviados?")) run(() => call(base, "DELETE"), "Aula excluída.", () => router.push("/aulas"));
              }}
            >
              Excluir aula
            </button>
          ) : null}
        </div>
        {access.canReview && lesson.status === "IN_REVIEW" ? (
          <label className="field">
            Publicar em (opcional; vazio publica ao aprovar)
            <input type="datetime-local" value={publishAt} onChange={(e) => setPublishAt(e.target.value)} />
          </label>
        ) : null}
        {lesson.publishAt ? <p className="subtle">Agendada: aparece para os alunos em {new Date(lesson.publishAt).toLocaleString("pt-BR", { timeZone: "America/Sao_Paulo", dateStyle: "short", timeStyle: "short" })}.</p> : null}
        {returning ? (
          <form className="admin-form" onSubmit={sendBack}>
            <label className="field">
              O que precisa ser ajustado?
              <textarea name="note" required maxLength={500} rows={3} />
            </label>
            <div className="actions">
              <button className="btn primary" type="submit" disabled={busy}>
                Devolver
              </button>
              <button className="btn secondary" type="button" onClick={() => setReturning(false)}>
                Cancelar
              </button>
            </div>
          </form>
        ) : null}
      </section>
    </>
  );
}
