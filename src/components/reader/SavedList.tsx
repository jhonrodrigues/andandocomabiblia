"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { useToast } from "@/components/shell/Toast";
import { readerHref } from "@/modules/reading/links";

interface Item {
  id: string;
  bookId: number;
  chapter: number;
  verse: number;
  editionCode: string;
  reference: string;
  verseText: string;
  note: string | null;
}
interface Group {
  bookId: number;
  bookName: string;
  verses: Item[];
}

export function SavedList({ groups }: { groups: Group[] }) {
  const router = useRouter();
  const toast = useToast();
  const [editing, setEditing] = useState<string | null>(null);
  const [text, setText] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function send(url: string, init: RequestInit, ok: string) {
    setBusy(true);
    setError("");
    const res = await fetch(url, { ...init, headers: { "Content-Type": "application/json" } }).catch(() => null);
    setBusy(false);
    if (!res?.ok) {
      setError("Não foi possível salvar a alteração. Tente novamente.");
      return;
    }
    setEditing(null);
    toast(ok);
    router.refresh();
  }

  return (
    <div className="saved-group">
      {groups.map((g) => (
        <section key={g.bookId} aria-label={g.bookName}>
          <h2>{g.bookName}</h2>
          <div className="stack">
            {g.verses.map((s) => (
              <article className="saved-card" key={s.id}>
                <header>
                  <strong>{s.reference}</strong>
                  <Link className="chip" href={readerHref({ bookId: s.bookId, chapter: s.chapter, edition: s.editionCode, mode: "livre", verse: s.verse })}>
                    Abrir versículo
                  </Link>
                </header>
                <blockquote className="quote">“{s.verseText}”</blockquote>
                {editing === s.id ? (
                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      void send(`/api/reader/saved/${s.id}`, { method: "PATCH", body: JSON.stringify({ note: text.trim() || null }) }, "Nota atualizada.");
                    }}
                  >
                    <label className="field">
                      Nota
                      <textarea
                        value={text}
                        onChange={(e) => setText(e.target.value)}
                        maxLength={1000}
                        style={{ minHeight: 90, width: "100%", border: "1px solid var(--line)", borderRadius: 9, padding: 9, font: "inherit" }}
                      />
                    </label>
                    {error ? (
                      <p className="form-error" role="alert">
                        {error}
                      </p>
                    ) : null}
                    <div className="actions">
                      <button className="btn primary" type="submit" disabled={busy}>
                        Salvar nota
                      </button>
                      <button className="btn secondary" type="button" onClick={() => setEditing(null)}>
                        Cancelar
                      </button>
                    </div>
                  </form>
                ) : (
                  <>
                    {s.note ? <p className="verse-note" style={{ marginLeft: 0 }}>{s.note}</p> : <p className="subtle">Sem nota.</p>}
                    <div className="actions" style={{ marginTop: 0 }}>
                      <button
                        className="btn secondary"
                        type="button"
                        onClick={() => {
                          setEditing(s.id);
                          setText(s.note ?? "");
                          setError("");
                        }}
                      >
                        {s.note ? "Editar nota" : "Adicionar nota"}
                      </button>
                      <button
                        className="btn secondary"
                        type="button"
                        disabled={busy}
                        onClick={() => { if (window.confirm("Remover este versículo e sua nota dos salvos?")) void send(`/api/reader/saved/${s.id}`, { method: "DELETE" }, "Removido dos salvos."); }}
                      >
                        Remover
                      </button>
                    </div>
                  </>
                )}
              </article>
            ))}
          </div>
        </section>
      ))}
    </div>
  );
}
