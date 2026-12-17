import type { Metadata } from "next";
import Link from "next/link";
import { AdminHead } from "@/components/admin/AdminHead";
import { ActivityChart } from "@/components/admin/ActivityChart";
import { ContentEngagement } from "@/components/admin/ContentEngagement";
import { campaignToday } from "@/lib/campaign";
import { longDate } from "@/lib/dates";
import { redirect } from "next/navigation";
import { requirePageCapability } from "@/modules/accounts/guards";
import { can } from "@/modules/accounts/permissions";
import { adminOverview } from "@/modules/admin/members";
import { dashboardActivity, dashboardNumber as number } from "@/modules/admin/dashboard";
import { dashboardPeriod } from "@/modules/admin/dashboard-series";
import { dashboardContent } from "@/modules/admin/dashboard-content";
import { TRACKS } from "@/modules/medals/catalog";

export const metadata: Metadata = { title: "Administração" };
const medals = new Map<string, string>(TRACKS.flatMap(({ track, medals }) => medals.map(([goal, name]) => [`${track}-${goal}`, name] as const)));

function Breakdown({ title, rows }: { title: string; rows: readonly (readonly [string, number])[] }) {
  const peak = Math.max(1, ...rows.map(([, n]) => n));
  return <section className="panel dashboard-breakdown">
    <h3>{title}</h3>
    {rows.length ? <ul>{rows.map(([label, n]) => <li key={label}>
      <span>{label}</span><strong>{number(n)}</strong><span className="meter" aria-hidden="true"><span style={{ width: `${n / peak * 100}%` }} /></span>
    </li>)}</ul> : <p className="subtle space">Sem registros no período.</p>}
  </section>;
}

export default async function AdminHome({ searchParams }: { searchParams: Promise<{ dias?: string | string[] }> }) {
  const user = await requirePageCapability("admin:access");
  // Professor e pastor sem outros perfis não têm o que ver no painel geral: vão direto para a própria seção.
  if (!can(user.roles, "progress:read") && !can(user.roles, "ebd:read") && !can(user.roles, "plan:manage")) {
    if (can(user.roles, "ebd:teach")) redirect("/aulas");
    if (can(user.roles, "content:write")) redirect("/meus-dias");
  }
  const period = dashboardPeriod((await searchParams).dias);
  const today = campaignToday();
  const [overview, activity] = await Promise.all([adminOverview(), dashboardActivity(user.roles, today, period)]);
  const content = await dashboardContent(user.roles, activity.start, today);
  const { progress, ebd, totals, plan, monthly } = activity;
  const metrics: [string, number][] = [["Membros ativos cadastrados", overview.members]];
  if (progress || ebd) metrics.push([progress ? "Membros participantes" : "Participantes da EBD", activity.participating]);
  if (progress) metrics.push(["Capítulos lidos", totals.reading], ["Devocionais concluídos", totals.devotionals], ["Medalhas conquistadas", totals.medals], ["Comentários feitos", totals.comments]);
  if (ebd) metrics.push(["Presenças na EBD", totals.morning + totals.evening]);
  const chart = (id: keyof (typeof activity.series)[number]["values"], title: string, detail: string) =>
    <ActivityChart id={id} key={id} title={title} detail={detail} monthly={monthly} points={activity.series.map(({ day, values }) => ({ day, count: values[id] ?? 0 }))} />;

  return <>
    <AdminHead user={user} section="admin" title="Painel administrativo" detail="Resumo da participação e do progresso na campanha Andando com a Bíblia." />
    {(progress || ebd) && <section className="dashboard-section" aria-labelledby="activity-title">
      <header className="dashboard-section-head">
        <div><h2 id="activity-title">Resumo da campanha</h2><p className="subtle">{activity.start ? `${longDate(activity.start)} a ${longDate(today)}` : `Todos os registros até ${longDate(today)}.`}</p></div>
        <nav className="dashboard-period" aria-label="Período dos gráficos">
          {([[7, "7 dias"], [30, "30 dias"], ["all", "Todo o histórico"]] as const).map(([days, label]) => <Link key={days} href={`/?dias=${days}`} scroll={false} aria-current={days === period ? "true" : undefined}>{label}</Link>)}
        </nav>
      </header>
      <dl className="dashboard-metrics dashboard-summary">
        {metrics.map(([label, value]) => <div key={label}><dt>{label}</dt><dd>{number(value)}</dd></div>)}
      </dl>
    </section>}

    {progress && <section className="panel dashboard-section" aria-labelledby="ranking-title">
      <h2 id="ranking-title">Top 10 de engajamento</h2>
      <p className="subtle">O ranking conta um dia ativo por data com leitura, devocional, comentário{ebd ? " ou presença na EBD" : ""}. Empates dividem a posição.</p>
      {activity.rank.length ? <div className="admin-table-wrap space" tabIndex={0} role="region" aria-label="Tabela de engajamento">
        <table className="admin-table"><thead><tr>{["Posição", "Membro", "Dias ativos", "Atividades", "Medalhas"].map((text) => <th key={text} scope="col">{text}</th>)}</tr></thead>
          <tbody>{activity.rank.map((r) => <tr key={r.id}><td>{r.position}º</td><th scope="row"><Link href={`/membros/${r.id}`}>{r.name}</Link></th><td>{number(r.days)}</td><td>{number(r.actions)}</td><td>{number(r.medals)}</td></tr>)}</tbody>
        </table>
      </div> : <p className="empty space">Nenhum membro participou no período.</p>}
    </section>}

    {progress && <section className="dashboard-section" aria-labelledby="reading-section">
      <header className="dashboard-section-head"><h2 id="reading-section">Progresso na leitura</h2></header>
      <div className="dashboard-charts">
        {chart("reading", "Capítulos lidos", "Leituras dos planos, por data do registro")}
        {chart("complete", "Dias completos do plano", "Dias concluídos por membro, pela data prevista no plano atual")}
      </div>
      {plan && <><p className="subtle space">Situação atual de todos os membros ativos no plano {plan.title}.</p>
        <div className="dashboard-breakdowns space">
          <Breakdown title="Porcentagem do plano concluída" rows={["0%", "Acima de 0% e abaixo de 25%", "25% a menos de 50%", "50% a menos de 75%", "75% a menos de 100%", "100%"].map((label, i) => [label, plan.progress[i]])} />
          <Breakdown title="Sequência atual de leitura" rows={["Sem sequência", "1–2 dias", "3–6 dias", "7 dias ou mais"].map((label, i) => [label, plan.streak[i]])} />
        </div></>}
    </section>}

    {progress && <section className="dashboard-section" aria-labelledby="devotions-section">
      <header className="dashboard-section-head"><h2 id="devotions-section">Devocionais e conquistas</h2></header>
      <div className="dashboard-charts">
        {chart("devotionals", "Devocionais concluídos", "Por data da conclusão")}
        {chart("medals", "Medalhas conquistadas", "Por data da conquista")}
      </div>
      <div className="space"><Breakdown title="Conquistas por tipo de medalha" rows={activity.medalCounts.map(([key, n]) => [medals.get(key) ?? key, n])} /></div>
    </section>}

    {progress && <section className="dashboard-section" aria-labelledby="community-section">
      <header className="dashboard-section-head"><h2 id="community-section">Comunidade</h2></header>
      <div className="dashboard-charts">
        {chart("comments", "Comentários feitos", "Comentários registrados nos vídeos")}
        {chart("likes", "Curtidas", "Curtidas mantidas nos vídeos, por data do registro")}
        {chart("saves", "Vídeos salvos", "Vídeos ainda salvos, por data do registro")}
      </div>
    </section>}

    {content && <ContentEngagement rows={content} />}

    {ebd && <section className="dashboard-section" aria-labelledby="attendance-section">
      <header className="dashboard-section-head"><h2 id="attendance-section">Presenças na EBD</h2></header>
      <div className="dashboard-charts">
        {chart("morning", "Turma das 9h", "Check-ins por data do encontro")}
        {chart("evening", "Turma das 17h", "Check-ins por data do encontro")}
      </div>
    </section>}
    {!progress && !ebd && <p className="panel subtle">Seu perfil não tem acesso aos dados de participação.</p>}
  </>;
}
