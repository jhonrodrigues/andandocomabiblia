import { longDate, monthTitle } from "@/lib/dates";

const number = new Intl.NumberFormat("pt-BR");
const shortDate = (day: string) => `${day.slice(8)}/${day.slice(5, 7)}`;

export function ActivityChart({ id, title, detail, points, monthly = false, showTotal = true }: {
  id: string;
  title: string;
  detail: string;
  points: { day: string; count: number }[];
  monthly?: boolean;
  showTotal?: boolean;
}) {
  const label = (day: string) => monthly ? day.slice(0, 7).split("-").reverse().join("/") : shortDate(day);
  const total = points.reduce((sum, p) => sum + p.count, 0);
  const peak = Math.max(1, ...points.map((p) => p.count));
  const step = Math.max(1, Math.ceil(peak / 3));
  return (
    <section className={`dashboard-chart dashboard-chart--${id}`} aria-labelledby={`${id}-title`}>
      <header className="dashboard-chart-head">
        <div><h3 id={`${id}-title`}>{title}</h3><p>{detail}</p></div>
        {showTotal && <div className="dashboard-chart-total"><strong>{number.format(total)}</strong><span>Total no período</span></div>}
      </header>
      <div className="dashboard-plot" aria-hidden="true">
        <div className="dashboard-scale">{[step * 3, step * 2, step, 0].map((n) => <span key={n}>{number.format(n)}</span>)}</div>
        <div className="dashboard-bars">
          {points.map(({ day, count }) => <span key={day} title={`${label(day)}: ${number.format(count)}`} style={{ height: `${count / (step * 3) * 100}%` }} />)}
        </div>
        {total === 0 && <p className="dashboard-empty">Sem registros no período</p>}
      </div>
      <div className="dashboard-dates" aria-hidden="true">
        {points.filter((_, i) => i === 0 || i === Math.floor(points.length / 2) || i === points.length - 1).map(({ day }) => <time key={day} dateTime={monthly ? day.slice(0, 7) : day}>{label(day)}</time>)}
      </div>
      <details className="dashboard-chart-data">
        <summary>{monthly ? "Ver dados por mês" : "Ver dados por dia"}</summary>
        <table aria-label={title}><thead><tr><th scope="col">Data</th><th scope="col">Total</th></tr></thead>
          <tbody>{points.map(({ day, count }) => <tr key={day}><td><time dateTime={monthly ? day.slice(0, 7) : day}>{monthly ? monthTitle(day) : longDate(day)}</time></td><td>{number.format(count)}</td></tr>)}</tbody>
        </table>
      </details>
    </section>
  );
}
