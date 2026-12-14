"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { useToast } from "@/components/shell/Toast";

interface Row {
  id: string;
  title: string;
  dateLabel: string;
  slotLabel: string;
  state: "active" | "expired" | "closed";
  attendances: number;
}

const STATE: Record<Row["state"], string> = { active: "Ativo", expired: "Expirado", closed: "Encerrado" };

export function EbdAdmin({ defaultDate, defaultTitle, slots, rows, canOperate }: { defaultDate: string; defaultTitle: string; slots: { value: string; label: string }[]; rows: Row[]; canOperate: boolean }) {
  const router = useRouter();
  const toast = useToast();
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const d = Object.fromEntries(new FormData(e.currentTarget)) as Record<string, string>;
    setBusy(true);
    setError("");
    const res = await fetch("/api/admin/ebd/sessions", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ date: d.date, title: d.title, slot: d.slot, ttlMinutes: Number(d.ttl) }),
    }).catch(() => null);
    const data = await res?.json().catch(() => null);
    setBusy(false);
    if (!res?.ok) {
      setError(data?.error?.message ?? "Não foi possível gerar o QR. Tente novamente.");
      return;
    }
    toast("QR gerado.");
    router.push(`/ebd/${data.id}`);
  }

  return (
    <div className="admin-grid">
      {canOperate ? (
        <form id="ebd-admin-form" className="panel" onSubmit={onSubmit}>
          <h2 className="heading">Gerar QR de presença</h2>
          <label className="field">
            Título da aula
            <input name="title" required maxLength={90} defaultValue={defaultTitle} />
          </label>
          <label className="field">
            Data da aula
            <input name="date" type="date" required defaultValue={defaultDate} />
          </label>
          <label className="field">
            Horário
            <select name="slot">
              {slots.map((s) => (
                <option key={s.value} value={s.value}>
                  {s.label}
                </option>
              ))}
            </select>
          </label>
          <label className="field">
            Validade do QR (minutos)
            <input name="ttl" type="number" min={1} max={240} defaultValue={15} required />
          </label>
          <p className="subtle space">Gerar de novo para o mesmo horário revoga o QR anterior.</p>
          <p className="subtle" role="alert">
            {error}
          </p>
          <div className="actions">
            <button className="btn primary" type="submit" disabled={busy}>
              Gerar QR Code
            </button>
          </div>
        </form>
      ) : (
        <section className="panel">
          <h2 className="heading">Somente consulta</h2>
          <p className="subtle">Seu perfil consulta os relatórios, mas não opera QRs.</p>
        </section>
      )}
      <section className="panel">
        <h2 className="heading">QRs gerados</h2>
        {rows.length ? (
          <ul className="admin-list">
            {rows.map((s) => (
              <li key={s.id}>
                <div>
                  <b>{s.title}</b>
                  <small>
                    {s.dateLabel} · {s.slotLabel} · {STATE[s.state]} · {s.attendances} {s.attendances === 1 ? "presença" : "presenças"}
                  </small>
                </div>
                {canOperate ? (
                  <Link className="btn secondary" href={`/ebd/${s.id}`} aria-label={`Ver QR de ${s.title}, ${s.dateLabel}, ${s.slotLabel}`}>
                    Ver QR
                  </Link>
                ) : null}
              </li>
            ))}
          </ul>
        ) : (
          <p className="empty">Os encontros aparecem aqui quando você gerar o primeiro QR.</p>
        )}
      </section>
    </div>
  );
}
