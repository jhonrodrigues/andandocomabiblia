"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { useToast } from "@/components/shell/Toast";

interface Report {
  days: { date: string; refs: unknown[] }[];
  issues: { line: number; text: string; reason: string }[];
  missingDates: string[];
  outOfRange: string[];
  totalChapters: number;
}

export function CalendarImport({ planId }: { planId: string }) {
  const router = useRouter();
  const toast = useToast();
  const [text, setText] = useState("");
  const [report, setReport] = useState<Report | null>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function send(mode: "preview" | "apply") {
    setBusy(true);
    setError("");
    const res = await fetch(`/api/admin/plans/${planId}/import`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ text, mode }),
    }).catch(() => null);
    const data = await res?.json().catch(() => null);
    setBusy(false);
    if (!res?.ok) {
      setError(data?.error?.message ?? "Não foi possível processar o calendário.");
      return;
    }
    setReport(data.report);
    if (data.applied) {
      toast("Calendário aplicado ao rascunho. Revise e publique.");
      router.refresh();
    }
  }

  const clean = report && report.issues.length === 0 && report.outOfRange.length === 0 && report.days.length > 0;

  return (
    <section className="panel space admin-form" aria-label="Importar calendário">
      <h2 className="heading">Importar calendário em lote</h2>
      <p className="subtle">
        Cole ou envie o calendário. Formatos: uma data por linha, como <code>2027-01-03;Gênesis 5;Gênesis 6;Mateus 2</code>, ou o JSON do arquivo de referência.
        Nada é publicado: a importação grava no rascunho e as leituras já marcadas pelos membros são preservadas.
      </p>
      <label className="field">
        Arquivo (.csv, .txt ou .json)
        <input type="file" accept=".csv,.txt,.json,text/plain,application/json" onChange={async (e) => { const f = e.target.files?.[0]; if (f) { setText(await f.text()); setReport(null); } }} />
      </label>
      <label className="field">
        Conteúdo
        <textarea value={text} onChange={(e) => { setText(e.target.value); setReport(null); }} maxLength={500000} style={{ minHeight: 160 }} />
      </label>
      <p className="subtle space" role="alert">
        {error}
      </p>
      <div className="actions">
        <button type="button" className="btn secondary" disabled={busy || text.length < 2} onClick={() => send("preview")}>
          Prévia e validação
        </button>
        <button type="button" className="btn primary" disabled={busy || !clean} onClick={() => send("apply")}>
          Aplicar ao rascunho
        </button>
      </div>
      {report ? (
        <div className="panel space" role="region" aria-label="Relatório da prévia">
          <h3 className="heading">Relatório</h3>
          <p>
            <b>{report.days.length}</b> dias válidos · <b>{report.totalChapters}</b> capítulos · <b>{report.issues.length}</b> linhas inválidas ·{" "}
            <b>{report.missingDates.length}</b> datas do período sem leitura
          </p>
          {report.outOfRange.length ? <p className="status error">Datas fora do período do plano: {report.outOfRange.slice(0, 5).join(", ")}{report.outOfRange.length > 5 ? "…" : ""}</p> : null}
          {report.issues.length ? (
            <ul className="admin-list">
              {report.issues.slice(0, 30).map((i, k) => (
                <li key={k}>
                  <span>
                    <b>Linha {i.line}</b>
                    <small>{i.reason}</small>
                    <small>{i.text.slice(0, 80)}</small>
                  </span>
                </li>
              ))}
            </ul>
          ) : null}
          {report.missingDates.length ? <p className="subtle">Datas sem leitura (primeiras): {report.missingDates.slice(0, 6).join(", ")}{report.missingDates.length > 6 ? "…" : ""}. Isso não impede aplicar, mas o plano só estará completo com os 365 dias.</p> : null}
          {clean ? <p className="status">Pronto para aplicar ao rascunho.</p> : null}
        </div>
      ) : null}
    </section>
  );
}
