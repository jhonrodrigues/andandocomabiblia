"use client";

import { useEffect, useRef, useState, type FormEvent, type KeyboardEvent } from "react";

interface Comment {
  id: string;
  author: string;
  body: string;
  createdAt: string;
  mine: boolean;
}

const MAX = 500;
const jsonHeaders = { "Content-Type": "application/json" };

function ago(iso: string): string {
  const seconds = Math.max(0, (Date.now() - new Date(iso).getTime()) / 1000);
  if (seconds < 60) return "agora";
  const minutes = Math.floor(seconds / 60);
  if (minutes < 60) return `há ${minutes} min`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `há ${hours} h`;
  const days = Math.floor(hours / 24);
  if (days < 7) return `há ${days} d`;
  return new Intl.DateTimeFormat("pt-BR", { day: "2-digit", month: "2-digit" }).format(new Date(iso));
}

interface Page {
  items: Comment[];
  total: number;
  nextBefore: string | null;
}

async function readError(res: Response | null, fallback: string) {
  const data = await res?.json().catch(() => null);
  return data?.error?.message ?? fallback;
}

async function fetchPage(date: string, before?: string): Promise<{ ok: true; data: Page } | { ok: false; message: string }> {
  const qs = new URLSearchParams({ date });
  if (before) qs.set("before", before);
  const res = await fetch(`/api/video-social/comments?${qs}`).catch(() => null);
  if (!res?.ok) return { ok: false, message: await readError(res, "Não foi possível carregar os comentários.") };
  return { ok: true, data: (await res.json()) as Page };
}

export function VideoComments({ date, open, onClose, onTotal }: { date: string; open: boolean; onClose: () => void; onTotal: (total: number) => void }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [items, setItems] = useState<Comment[]>([]);
  const [total, setTotal] = useState(0);
  const [nextBefore, setNextBefore] = useState<string | null>(null);
  const [loaded, setLoaded] = useState(false);
  const [loading, setLoading] = useState(false);
  const [loadError, setLoadError] = useState("");
  const [attempt, setAttempt] = useState(0);
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const [formError, setFormError] = useState("");
  const [status, setStatus] = useState("");
  const [reported, setReported] = useState<ReadonlySet<string>>(new Set());

  useEffect(() => {
    const d = dialog.current;
    if (!d) return;
    if (open && !d.open) d.showModal();
    if (!open && d.open) d.close();
  }, [open]);

  function apply(data: Page, append: boolean) {
    setItems((current) => (append ? [...current, ...data.items] : data.items));
    setTotal(data.total);
    onTotal(data.total);
    setNextBefore(data.nextBefore);
    setLoaded(true);
  }

  // Primeira abertura (e nova tentativa): a busca só altera o estado depois do await.
  useEffect(() => {
    if (!open || loaded) return;
    let cancelled = false;
    void fetchPage(date).then((result) => {
      if (cancelled) return;
      if (result.ok) apply(result.data, false);
      else setLoadError(result.message);
    });
    return () => {
      cancelled = true;
    };
    // apply só usa setters estáveis e o callback do pai.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, loaded, attempt, date]);

  async function loadMore(before: string) {
    setLoading(true);
    const result = await fetchPage(date, before);
    setLoading(false);
    if (result.ok) apply(result.data, true);
    else setStatus(result.message);
  }

  function setCount(next: number) {
    setTotal(next);
    onTotal(next);
  }

  async function submit(e?: FormEvent) {
    e?.preventDefault();
    const body = text.trim();
    if (!body || busy) return;
    setBusy(true);
    setFormError("");
    const res = await fetch("/api/video-social/comments", { method: "POST", headers: jsonHeaders, body: JSON.stringify({ date, body }) }).catch(() => null);
    setBusy(false);
    if (!res?.ok) {
      setFormError(await readError(res, "Não foi possível enviar. Tente novamente."));
      return;
    }
    const data = (await res.json()) as { comment: Comment };
    setItems((current) => [data.comment, ...current]);
    setCount(total + 1);
    setText("");
    setStatus("Comentário enviado.");
  }

  function onKeyDown(e: KeyboardEvent<HTMLTextAreaElement>) {
    if (e.key === "Enter" && (e.ctrlKey || e.metaKey)) void submit();
  }

  async function remove(id: string) {
    if (!window.confirm("Excluir o seu comentário?")) return;
    const res = await fetch(`/api/video-social/comments/${id}`, { method: "DELETE" }).catch(() => null);
    if (!res?.ok) {
      setStatus(await readError(res, "Não foi possível excluir."));
      return;
    }
    setItems((current) => current.filter((c) => c.id !== id));
    setCount(Math.max(0, total - 1));
    setStatus("Comentário excluído.");
  }

  async function block(c: Comment) {
    if (!window.confirm(`Bloquear ${c.author}? Você deixa de ver os comentários dessa pessoa. Para desfazer, vá em Perfil → Pessoas bloqueadas.`)) return;
    const res = await fetch(`/api/video-social/comments/${c.id}/block`, { method: "POST" }).catch(() => null);
    if (!res?.ok) {
      setStatus(await readError(res, "Não foi possível bloquear."));
      return;
    }
    setLoaded(false); // recarrega a lista sem os comentários da pessoa
    setNextBefore(null);
    setStatus("Pessoa bloqueada.");
  }

  async function report(id: string) {
    if (!window.confirm("Denunciar este comentário à equipe?")) return;
    const res = await fetch(`/api/video-social/comments/${id}/report`, { method: "POST" }).catch(() => null);
    if (!res?.ok) {
      setStatus(await readError(res, "Não foi possível denunciar."));
      return;
    }
    const data = (await res.json()) as { hidden: boolean };
    if (data.hidden) {
      setItems((current) => current.filter((c) => c.id !== id));
      setCount(Math.max(0, total - 1));
    } else setReported((current) => new Set(current).add(id));
    setStatus("Denúncia enviada. A equipe vai revisar.");
  }

  return (
    <dialog
      ref={dialog}
      className="video-sheet"
      aria-labelledby="video-sheet-title"
      onClose={onClose}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="video-sheet-body">
        <header className="video-sheet-head">
          <h2 id="video-sheet-title">
            Comentários <span>{total}</span>
          </h2>
          <button type="button" className="video-sheet-close" aria-label="Fechar comentários" onClick={onClose}>
            <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round">
              <path d="M6 6l12 12M18 6 6 18" />
            </svg>
          </button>
        </header>

        <div className="video-sheet-list">
          {loadError ? (
            <p className="video-sheet-note" role="alert">
              {loadError}{" "}
              <button
                type="button"
                className="video-sheet-link"
                onClick={() => {
                  setLoadError("");
                  setAttempt((n) => n + 1);
                }}
              >
                Tentar de novo
              </button>
            </p>
          ) : !loaded ? (
            <p className="video-sheet-note">Carregando comentários…</p>
          ) : items.length === 0 ? (
            <p className="video-sheet-note">Ainda não há comentários. Seja o primeiro a compartilhar o que este vídeo despertou.</p>
          ) : (
            <ul>
              {items.map((c) => (
                <li key={c.id} className="video-comment">
                  <div className="video-comment-meta">
                    <strong>{c.author}</strong>
                    <span>{ago(c.createdAt)}</span>
                  </div>
                  <p>{c.body}</p>
                  <div className="video-comment-actions">
                    {c.mine ? (
                      <button type="button" className="video-sheet-link" onClick={() => void remove(c.id)}>
                        Excluir
                      </button>
                    ) : reported.has(c.id) ? (
                      <span>Denunciado</span>
                    ) : (
                      <button type="button" className="video-sheet-link" onClick={() => void report(c.id)}>
                        Denunciar
                      </button>
                    )}
                    {c.mine ? null : (
                      <button type="button" className="video-sheet-link" onClick={() => void block(c)}>
                        Bloquear
                      </button>
                    )}
                  </div>
                </li>
              ))}
            </ul>
          )}
          {nextBefore ? (
            <button type="button" className="video-sheet-more" disabled={loading} onClick={() => void loadMore(nextBefore)}>
              {loading ? "Carregando…" : "Ver mais comentários"}
            </button>
          ) : null}
        </div>

        <p className="sr-only" role="status" aria-live="polite">
          {status}
        </p>

        <form className="video-sheet-form" onSubmit={submit}>
          <label className="sr-only" htmlFor="video-comment-text">
            Escreva um comentário
          </label>
          <textarea
            id="video-comment-text"
            rows={2}
            maxLength={MAX}
            placeholder="Escreva um comentário…"
            value={text}
            onChange={(e) => setText(e.target.value)}
            onKeyDown={onKeyDown}
          />
          <div className="video-sheet-send">
            <span className="video-sheet-count" data-near={text.length > MAX - 80}>
              {text.length}/{MAX}
            </span>
            <button type="submit" className="video-send" disabled={!text.trim() || busy}>
              {busy ? "Enviando…" : "Enviar"}
            </button>
          </div>
          <p className="video-sheet-rules">
            Ao enviar, você concorda com as{" "}
            <a href="/suporte#regras" target="_blank" rel="noreferrer">
              regras dos comentários
            </a>
            .
          </p>
          {formError ? (
            <p className="video-sheet-error" role="alert">
              {formError}
            </p>
          ) : null}
        </form>
      </div>
    </dialog>
  );
}
