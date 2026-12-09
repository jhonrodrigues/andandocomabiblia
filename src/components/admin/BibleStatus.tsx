"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

interface Check {
  ok: boolean;
  at: string;
  edition: string;
  simulated: boolean;
  books?: number;
  verses?: number;
  ms?: number;
  error?: string;
}

export function BibleStatus({
  status,
  last,
  canTest,
}: {
  status: { configured: boolean; provider: string | null; simulated: boolean; baseUrlHost: string | null; authConfigured: boolean };
  last: Check | null;
  canTest: boolean;
}) {
  const router = useRouter();
  const [check, setCheck] = useState<Check | null>(last);
  const [busy, setBusy] = useState(false);

  async function test() {
    setBusy(true);
    const res = await fetch("/api/admin/status/test", { method: "POST" }).catch(() => null);
    setBusy(false);
    const data = await res?.json().catch(() => null);
    if (res?.ok) setCheck(data);
    else setCheck({ ok: false, at: new Date().toISOString(), edition: "—", simulated: false, error: data?.error?.message ?? "Não foi possível testar." });
    router.refresh();
  }

  const verdict = !check
    ? "Nunca testado"
    : check.ok
      ? check.simulated
        ? "OK, mas é o servidor de teste (texto simulado)"
        : `OK · ${check.books} livros, Gênesis 1 com ${check.verses} versículos (${check.edition})`
      : `Falhou · ${check.error}`;

  return (
    <section className="panel space integration" aria-label="Integração da Bíblia">
      <div className="admin-meta">
        <h2 className="heading">Integração da API bíblica</h2>
        <span className="badge">{status.configured ? (status.simulated ? "Texto simulado" : "Configurada") : "Não configurada"}</span>
      </div>
      <dl>
        <dt>Provedor</dt>
        <dd>{status.provider ?? "—"}</dd>
        <dt>Servidor</dt>
        <dd>{status.baseUrlHost ?? "—"}</dd>
        <dt>Token no servidor</dt>
        <dd>{status.authConfigured ? "Configurado (enviado ao servidor acima)" : "Ausente"}</dd>
        <dt>Último teste</dt>
        <dd id="bible-check" aria-live="polite">
          {verdict}
          {check ? <small style={{ display: "block", color: "var(--slate)", fontWeight: 400 }}>{new Date(check.at).toLocaleString("pt-BR", { timeZone: "America/Sao_Paulo" })}</small> : null}
        </dd>
      </dl>
      {status.simulated ? <p className="status">O leitor está usando o servidor de teste local. O texto exibido NÃO vem da API bíblica real.</p> : null}
      {canTest ? (
        <div className="actions">
          <button type="button" className="btn secondary" onClick={test} disabled={busy}>
            {busy ? "Testando…" : "Testar conexão"}
          </button>
        </div>
      ) : null}
    </section>
  );
}
