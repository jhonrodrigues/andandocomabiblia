"use client";

import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { useToast } from "@/components/shell/Toast";

interface Ed {
  code: string;
  name: string;
  sourceId: string;
  language: string;
  isActive: boolean;
  isDefault: boolean;
  rightsStatus: string;
  cacheAllowed: boolean;
  sourceNote: string | null;
}

async function call(url: string, method: string, body?: unknown) {
  const res = await fetch(url, { method, headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) }).catch(() => null);
  const data = await res?.json().catch(() => null);
  if (!res?.ok) throw new Error(data?.error?.message ?? "Não foi possível concluir. Tente novamente.");
  return data;
}

export function VersionsAdmin({ editions }: { editions: Ed[] }) {
  const router = useRouter();
  const toast = useToast();
  const [editing, setEditing] = useState<Ed | null>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function run(task: () => Promise<string>) {
    setBusy(true);
    setError("");
    try {
      const msg = await task();
      toast(msg);
      router.refresh();
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }

  const patch = (code: string, body: object, msg: string) => run(async () => { await call(`/api/admin/versions/${code}`, "PATCH", body); return msg; });

  function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const d = Object.fromEntries(new FormData(e.currentTarget)) as Record<string, string>;
    const form = e.currentTarget;
    void run(async () => {
      if (editing) {
        await call(`/api/admin/versions/${editing.code}`, "PATCH", { name: d.name, sourceId: d.sourceId, sourceNote: d.sourceNote || null, rightsStatus: d.rightsStatus });
        setEditing(null);
        return "Edição atualizada.";
      }
      await call("/api/admin/versions", "POST", { code: d.code, name: d.name, sourceId: d.sourceId, sourceNote: d.sourceNote || null, rightsStatus: d.rightsStatus });
      form.reset();
      return "Edição cadastrada (inativa até confirmar o uso e ativar).";
    });
  }

  return (
    <>
      <section className="panel">
        <h2 className="heading">Catálogo</h2>
        <ul className="admin-list">
          {editions.map((v) => (
            <li key={v.code} style={{ flexWrap: "wrap" }}>
              <div>
                <b>
                  {v.code} · {v.name}
                </b>
                <small>
                  {v.isActive ? "Ativa" : "Inativa"} · uso {v.rightsStatus === "CONFIRMED" ? "confirmado" : "pendente"}
                  {v.isDefault ? " · Padrão" : ""}
                  {v.cacheAllowed ? " · cache liberado" : ""}
                </small>
                <small>Fonte: {v.sourceId}{v.sourceNote ? ` · ${v.sourceNote}` : ""}</small>
              </div>
              <div className="actions" style={{ margin: 0 }}>
                <button type="button" className="btn secondary" onClick={() => setEditing(v)} aria-label={`Editar ${v.code}`}>
                  Editar
                </button>
                <button type="button" className="btn secondary" disabled={busy} aria-label={`${v.isActive ? "Desativar" : "Ativar"} ${v.code}`} onClick={() => patch(v.code, { isActive: !v.isActive }, v.isActive ? "Edição desativada." : "Edição ativada.")}>
                  {v.isActive ? "Desativar" : "Ativar"}
                </button>
                {v.isActive && !v.isDefault ? (
                  <button type="button" className="btn secondary" disabled={busy} onClick={() => patch(v.code, { isDefault: true }, "Edição padrão atualizada.")} aria-label={`Definir ${v.code} como padrão`}>
                    Definir padrão
                  </button>
                ) : null}
                {v.rightsStatus === "CONFIRMED" ? (
                  <button type="button" className="btn secondary" disabled={busy} onClick={() => patch(v.code, { cacheAllowed: !v.cacheAllowed }, v.cacheAllowed ? "Cache desligado." : "Cache liberado.")} aria-label={`${v.cacheAllowed ? "Desligar" : "Liberar"} cache de ${v.code}`}>
                    {v.cacheAllowed ? "Desligar cache" : "Liberar cache"}
                  </button>
                ) : null}
              </div>
            </li>
          ))}
        </ul>
      </section>

      <form id="version-admin-form" key={editing?.code ?? "new"} className="panel admin-form space" onSubmit={onSubmit}>
        <h2 className="heading">{editing ? `Editar ${editing.code}` : "Cadastrar edição"}</h2>
        <label className="field">
          Sigla
          <input name="code" required maxLength={12} defaultValue={editing?.code} readOnly={!!editing} />
        </label>
        <label className="field">
          Nome da edição
          <input name="name" required maxLength={90} defaultValue={editing?.name} />
        </label>
        <label className="field">
          Identificador na fonte (api.bible: seguido do ID da edição)
          <input name="sourceId" required maxLength={60} defaultValue={editing?.sourceId} />
        </label>
        <label className="field">
          Observação da fonte
          <input name="sourceNote" maxLength={220} defaultValue={editing?.sourceNote ?? ""} />
        </label>
        <label className="field">
          Situação de uso
          <select name="rightsStatus" defaultValue={editing?.rightsStatus ?? "PENDING"}>
            <option value="PENDING">Pendente</option>
            <option value="CONFIRMED">Confirmada</option>
          </select>
        </label>
        <p className="subtle space" role="alert">
          {error}
        </p>
        <div className="actions">
          <button className="btn primary" type="submit" disabled={busy}>
            {editing ? "Salvar alterações" : "Cadastrar edição"}
          </button>
          {editing ? (
            <button className="btn secondary" type="button" onClick={() => setEditing(null)}>
              Cancelar
            </button>
          ) : null}
        </div>
      </form>
    </>
  );
}
