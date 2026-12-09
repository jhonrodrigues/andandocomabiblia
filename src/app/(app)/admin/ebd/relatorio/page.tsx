import type { Metadata } from "next";
import { AdminHead } from "@/components/admin/AdminHead";
import { isDateOnly, longDate } from "@/lib/dates";
import { requirePageCapability } from "@/modules/accounts/guards";
import { attendanceReport, readableSlots, SLOT_LABEL } from "@/modules/ebd/service";

export const metadata: Metadata = { title: "Relatório da EBD" };

export default async function EbdReport({ searchParams }: { searchParams: Promise<{ from?: string; to?: string; slot?: string }> }) {
  const user = await requirePageCapability("ebd:read");
  const sp = await searchParams;
  const from = sp.from && isDateOnly(sp.from) ? sp.from : undefined;
  const to = sp.to && isDateOnly(sp.to) ? sp.to : undefined;
  const slot = sp.slot === "MORNING" || sp.slot === "EVENING" ? sp.slot : undefined;
  const [report, slots] = await Promise.all([attendanceReport(user, { from, to, slot }), readableSlots(user)]);
  return (
    <>
      <AdminHead user={user} section="ebd" title="Relatório de presenças" detail="Filtre por período e horário. Acesso restrito ao seu escopo." />
      <section className="panel">
        <form method="get" action="/admin/ebd/relatorio" role="search">
          <div className="actions">
            <label className="field" style={{ marginTop: 0 }}>
              De
              <input type="date" name="from" defaultValue={from} />
            </label>
            <label className="field" style={{ marginTop: 0 }}>
              Até
              <input type="date" name="to" defaultValue={to} />
            </label>
            <label className="field" style={{ marginTop: 0 }}>
              Horário
              <select name="slot" defaultValue={slot ?? ""}>
                <option value="">Todos</option>
                {slots.map((s) => (
                  <option key={s} value={s}>
                    {SLOT_LABEL[s]}
                  </option>
                ))}
              </select>
            </label>
            <button className="btn primary" type="submit" style={{ alignSelf: "end" }}>
              Filtrar
            </button>
          </div>
        </form>
      </section>
      <div className="stats space">
        <div className="stat">
          <strong>{report.total}</strong>
          <span className="subtle">Presenças</span>
        </div>
        <div className="stat">
          <strong>{report.bySlot.MORNING}</strong>
          <span className="subtle">Turma das 9h</span>
        </div>
        <div className="stat">
          <strong>{report.bySlot.EVENING}</strong>
          <span className="subtle">Turma das 17h</span>
        </div>
      </div>
      <section className="panel space">
        <h2 className="heading">Totais por encontro</h2>
        {report.meetings.length ? (
          <div className="admin-table-wrap" tabIndex={0} role="region" aria-label="Tabela rolável">
            <table className="admin-table">
              <thead>
                <tr><th>Encontro</th><th>Data</th><th>9h</th><th>17h</th><th>Total</th></tr>
              </thead>
              <tbody>
                {report.meetings.map((m) => (
                  <tr key={m.date}><td>{m.title}</td><td>{longDate(m.date)}</td><td>{m.MORNING}</td><td>{m.EVENING}</td><td>{m.total}</td></tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <p className="empty">Nenhuma presença neste filtro.</p>
        )}
      </section>
      <section className="panel space">
        <h2 className="heading">Presenças</h2>
        {report.rows.length ? (
          <ul className="admin-list">
            {report.rows.map((r) => (
              <li key={r.id}>
                <span><b>{r.name}</b><small>{longDate(r.date)} · {SLOT_LABEL[r.slot]}</small></span>
                <span className="badge">{new Date(r.checkedInAt).toLocaleTimeString("pt-BR", { timeZone: "America/Sao_Paulo", hour: "2-digit", minute: "2-digit" })}</span>
              </li>
            ))}
          </ul>
        ) : (
          <p className="empty">Sem registros.</p>
        )}
      </section>
    </>
  );
}
