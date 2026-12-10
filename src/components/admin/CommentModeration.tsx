"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { useToast } from "@/components/shell/Toast";

interface Row {
  id: string;
  author: string;
  body: string;
  hidden: boolean;
  autoHidden: boolean;
  reports: number;
  createdAt: string;
}

const when = (iso: string) => new Intl.DateTimeFormat("pt-BR", { dateStyle: "short", timeStyle: "short", timeZone: "America/Sao_Paulo" }).format(new Date(iso));

export function CommentModeration({ rows, filter }: { rows: Row[]; filter: "pending" | "all" }) {
  const router = useRouter();
  const toast = useToast();
  const [busy, setBusy] = useState<string | null>(null);

  async function act(id: string, action: "hide" | "show" | "delete") {
    if (action === "delete" && !window.confirm("Excluir este comentário definitivamente?")) return;
    setBusy(id);
    const res = await fetch(`/api/admin/video-comments/${id}`, { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action }) }).catch(() => null);
    setBusy(null);
    if (!res?.ok) {
      toast("Não foi possível concluir a ação. Tente novamente.");
      return;
    }
    toast(action === "delete" ? "Comentário excluído." : action === "hide" ? "Comentário ocultado." : "Comentário restaurado.");
    router.refresh();
  }

  if (!rows.length) {
    return (
      <div className="panel space">
        <p className="subtle">{filter === "pending" ? "Nenhum comentário para revisar." : "Ainda não há comentários."}</p>
      </div>
    );
  }
  return (
    <div className="stack space" id="comment-moderation">
      {rows.map((c) => (
        <article className="panel comment-mod" key={c.id} data-hidden={c.hidden}>
          <header className="comment-mod-head">
            <strong>{c.author}</strong>
            <span className="subtle">{when(c.createdAt)}</span>
            {c.hidden ? <span className="badge">{c.autoHidden ? "Oculto por denúncias" : "Oculto"}</span> : null}
            {c.reports ? <span className="badge">{c.reports} {c.reports === 1 ? "denúncia" : "denúncias"}</span> : null}
          </header>
          <p className="comment-mod-body">{c.body}</p>
          <div className="actions">
            {c.hidden ? (
              <button className="btn secondary" type="button" disabled={busy === c.id} onClick={() => act(c.id, "show")}>
                Restaurar
              </button>
            ) : (
              <button className="btn secondary" type="button" disabled={busy === c.id} onClick={() => act(c.id, "hide")}>
                Ocultar
              </button>
            )}
            <button className="btn secondary" type="button" disabled={busy === c.id} onClick={() => act(c.id, "delete")}>
              Excluir
            </button>
          </div>
        </article>
      ))}
    </div>
  );
}
