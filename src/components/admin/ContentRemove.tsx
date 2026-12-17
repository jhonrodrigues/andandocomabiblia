"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { useToast } from "@/components/shell/Toast";
import { CONTENT_KINDS, KIND_LABEL } from "@/modules/content/labels";
import type { getAdminEntries } from "@/modules/content/service";

type Kind = (typeof CONTENT_KINDS)[number];

/** Situação de cada item da data, com descarte de rascunho e despublicação. */
export function ContentRemove({ date, entries }: { date: string; entries: Awaited<ReturnType<typeof getAdminEntries>> }) {
  const router = useRouter();
  const toast = useToast();
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const kinds = CONTENT_KINDS.filter((k) => entries[k].hasDraft || entries[k].hasPublished);

  async function remove(kind: Kind, version: "draft" | "published") {
    const description = version === "draft"
      ? "Excluir o rascunho e cancelar qualquer agendamento? O conteúdo publicado, se existir, será mantido."
      : "Despublicar este conteúdo? Ele deixará de aparecer para os membros. O rascunho, se existir, será mantido.";
    if (!window.confirm(description)) return;
    setBusy(true);
    setError("");
    const res = await fetch("/api/admin/content", { method: "DELETE", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ date, kind, version }) }).catch(() => null);
    const data = await res?.json().catch(() => null);
    setBusy(false);
    if (!res?.ok) return setError(data?.error?.message ?? "Não foi possível remover o conteúdo. Tente novamente.");
    toast(version === "draft" ? "Rascunho excluído." : "Conteúdo despublicado.");
    router.refresh();
  }

  if (!kinds.length) return null;
  return (
    <section className="panel space" aria-labelledby="remover-titulo">
      <h2 className="heading" id="remover-titulo">Remover conteúdo desta data</h2>
      <ul className="admin-list">
        {kinds.map((k) => (
          <li key={k} aria-label={KIND_LABEL[k]} style={{ flexWrap: "wrap" }}>
            <div>
              <b>{KIND_LABEL[k]}</b>
              <small className="content-status">{entries[k].status}{entries[k].scheduledAt ? ` · ${new Date(entries[k].scheduledAt).toLocaleString("pt-BR", { timeZone: "America/Sao_Paulo", dateStyle: "short", timeStyle: "short" })}` : ""}</small>
            </div>
            <span className="actions" style={{ margin: 0, maxWidth: "100%" }}>
              {entries[k].hasDraft ? <button type="button" className="content-remove" disabled={busy} onClick={() => remove(k, "draft")}>{entries[k].scheduledAt ? "Excluir rascunho e cancelar agendamento" : "Excluir rascunho"}</button> : null}
              {entries[k].hasPublished ? <button type="button" className="content-remove" disabled={busy} onClick={() => remove(k, "published")}>Despublicar</button> : null}
            </span>
          </li>
        ))}
      </ul>
      {error ? <p className="status error" role="alert">{error}</p> : null}
    </section>
  );
}
