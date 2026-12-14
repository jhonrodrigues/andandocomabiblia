import Link from "next/link";
import { longDate } from "@/lib/dates";
import type { dashboardContent } from "@/modules/admin/dashboard-content";
import { ActivityChart } from "./ActivityChart";

type Rows = NonNullable<Awaited<ReturnType<typeof dashboardContent>>>;
const number = new Intl.NumberFormat("pt-BR");
const format = (value: number | null) => value === null ? "—" : number.format(value);

export function ContentEngagement({ rows }: { rows: Rows }) {
  return <section className="dashboard-section" aria-labelledby="content-engagement-title">
    <header className="dashboard-section-head"><div>
      <h2 id="content-engagement-title">Engajamento por conteúdo do dia</h2>
      <p className="subtle">O período filtra a data do conteúdo. Interações posteriores entram na mesma publicação.{rows.length > 30 ? " Os gráficos mostram as 30 datas mais recentes; a tabela cobre todo o período." : ""}</p>
    </div></header>
    {rows.length === 0 ? <p className="empty">Nenhum devocional ou vídeo publicado para as datas selecionadas.</p> : <>
      <div className="dashboard-charts">
        {([
          ["completed", "Pessoas que concluíram o devocional"],
          ["likes", "Pessoas que curtiram o vídeo"],
          ["commenters", "Pessoas que comentaram no vídeo"],
        ] as const).map(([key, title]) => <ActivityChart key={key} id={`content-${key}`} title={title} detail="Por data do conteúdo" points={rows.slice(-30).filter((row) => row[key] !== null).map((row) => ({ day: row.day, count: row[key] ?? 0 }))} showTotal={false} />)}
      </div>
      <div className="panel space">
        <h3>Publicações e interações</h3>
        <p className="subtle space">Os comentários contabilizados são os visíveis. Se o mesmo vídeo foi publicado em várias datas, ele mantém as mesmas contagens.</p>
        <div className="admin-table-wrap space" tabIndex={0} role="region" aria-label="Engajamento por publicação">
          <table className="admin-table"><thead><tr>{["Data", "Devocional", "Concluíram", "Vídeo", "Curtiram", "Comentaram", "Comentários", "Salvamentos"].map((label) => <th scope="col" key={label}>{label}</th>)}</tr></thead>
            <tbody>{[...rows].reverse().map((row) => <tr key={row.day}>
              <th scope="row"><time dateTime={row.day}>{longDate(row.day)}</time></th>
              <td>{row.devotional ? <Link href={`/conteudo?data=${row.day}#editor-devotional`}>{row.devotional}</Link> : "—"}</td>
              <td>{format(row.completed)}</td><td>{row.video ?? "—"}</td><td>{format(row.likes)}</td><td>{format(row.commenters)}</td><td>{format(row.comments)}</td><td>{format(row.saves)}</td>
            </tr>)}</tbody>
          </table>
        </div>
      </div>
    </>}
  </section>;
}
