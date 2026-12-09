"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { useToast } from "@/components/shell/Toast";

export function QrPanel({
  id, title, dateLabel, slotLabel, svg, expiresAt, state, attendances, url,
}: {
  id: string; title: string; dateLabel: string; slotLabel: string; svg: string; expiresAt: string;
  state: "active" | "expired" | "closed"; attendances: number; url: string;
}) {
  const router = useRouter();
  const toast = useToast();
  // Calcula no navegador depois da hidratação; Date.now() durante SSR pode mudar antes do primeiro render cliente.
  const [left, setLeft] = useState<number | null>(null);
  const [busy, setBusy] = useState(false);
  const active = state === "active" && (left === null || left > 0);

  useEffect(() => {
    const tick = () => setLeft(Math.max(0, Math.floor((new Date(expiresAt).getTime() - Date.now()) / 1000)));
    const first = setTimeout(tick, 0);
    const t = setInterval(tick, 1000);
    return () => { clearTimeout(first); clearInterval(t); };
  }, [expiresAt]);
  // Atualiza a contagem de presenças enquanto o QR está no telão.
  useEffect(() => {
    if (!active) return;
    const t = setInterval(() => router.refresh(), 10_000);
    return () => clearInterval(t);
  }, [active, router]);

  async function act(path: string, ok: string) {
    setBusy(true);
    const res = await fetch(`/api/admin/ebd/sessions/${id}/${path}`, { method: "POST" }).catch(() => null);
    const data = await res?.json().catch(() => null);
    setBusy(false);
    if (!res?.ok) {
      toast(data?.error?.message ?? "Não foi possível concluir.");
      return;
    }
    toast(ok);
    if (path === "renew") router.push(`/ebd/${data.id}`);
    else router.refresh();
  }

  const mm = String(Math.floor((left ?? 0) / 60)).padStart(2, "0");
  const ss = String((left ?? 0) % 60).padStart(2, "0");

  return (
    <section className="panel qr-card">
      <h2 className="heading">{title}</h2>
      <p>
        {dateLabel} · {slotLabel}
      </p>
      <p className="subtle" id="qr-time" role="timer" aria-live="off">
        {active ? (left === null ? "Calculando validade…" : `Expira em ${mm}:${ss}`) : state === "closed" ? "QR encerrado" : "QR expirado"}
      </p>
      {active ? (
        <div className="qr-art" style={{ background: "white", padding: 0 }} role="img" aria-label="QR Code para check-in da aula" dangerouslySetInnerHTML={{ __html: svg }} />
      ) : (
        <p className="empty" id="qr-closed">
          Este QR não está mais ativo. Gere um novo para este horário.
        </p>
      )}
      <p className="subtle" id="qr-count">
        {attendances} {attendances === 1 ? "presença registrada" : "presenças registradas"} neste horário
      </p>
      {active ? <p className="subtle" style={{ wordBreak: "break-all" }}>{url}</p> : null}
      <div className="actions">
        {active ? (
          <button type="button" className="btn secondary" disabled={busy} onClick={() => act("close", "QR encerrado.")}>
            Encerrar QR
          </button>
        ) : null}
        <button type="button" className={`btn ${active ? "secondary" : "primary"}`} disabled={busy} onClick={() => act("renew", "Novo QR gerado; o anterior foi revogado.")}>
          {active ? "Renovar QR" : "Gerar novo QR"}
        </button>
        <Link href="/ebd" className="btn secondary">
          Voltar aos encontros
        </Link>
      </div>
    </section>
  );
}
