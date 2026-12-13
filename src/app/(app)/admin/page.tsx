import type { Metadata } from "next";
import Link from "next/link";
import { ActivityChart } from "@/components/admin/ActivityChart";
import { AdminHead } from "@/components/admin/AdminHead";
import { BibleStatus } from "@/components/admin/BibleStatus";
import { lastConnectionCheck } from "@/modules/bible/editions-admin";
import { Tile } from "@/components/ui/primitives";
import { getBibleProviderStatus } from "@/integrations/bible";
import { requirePageCapability } from "@/modules/accounts/guards";
import { can } from "@/modules/accounts/permissions";
import { adminOverview } from "@/modules/admin/members";
import { dashboardActivity } from "@/modules/admin/dashboard";
import { dashboardPeriod } from "@/modules/admin/dashboard-series";
import { campaignToday } from "@/lib/campaign";
import { longDate } from "@/lib/dates";
import { Icon } from "@/components/ui/Icon";

export const metadata: Metadata = { title: "Administração" };

export default async function AdminHome({ searchParams }: { searchParams: Promise<{ dias?: string | string[] }> }) {
  const user = await requirePageCapability("admin:access");
  const period = dashboardPeriod((await searchParams).dias);
  const today = campaignToday();
  const [o, last, activity] = await Promise.all([adminOverview(), lastConnectionCheck(), dashboardActivity(user.roles, today, period)]);
  const bible = getBibleProviderStatus();
  const tiles = [
    { href: "/planos", title: "Planos de leitura", detail: "Datas, capítulos e publicação", icon: "cal" as const, cap: "plan:manage" as const },
    { href: "/conteudo", title: "Conteúdo diário", detail: "Devocional, vídeo e versículo", icon: "leaf" as const, cap: "plan:manage" as const },
    { href: "/ebd", title: "Encontros da EBD", detail: "Gerar QR e acompanhar presenças", icon: "ebd" as const, cap: "ebd:read" as const },
    { href: "/membros", title: "Progresso dos membros", detail: "Leituras concluídas e check-ins", icon: "chart" as const, cap: "progress:read" as const },
    { href: "/versoes", title: "Versões da Bíblia", detail: "Catálogo, fonte e edição padrão", icon: "book" as const, cap: "versions:manage" as const },
    { href: "/comunidade", title: "Comunidade", detail: "Editar o convite do WhatsApp", icon: "people" as const, cap: "plan:manage" as const },
  ].filter((t) => can(user.roles, t.cap));

  return (
    <>
      <AdminHead user={user} section="admin" title="Painel administrativo" detail="Acompanhe a participação e gerencie a campanha Andando com a Bíblia.">
        <time className="dashboard-today" dateTime={today}><Icon name="cal" />{longDate(today)}</time>
      </AdminHead>
      <dl className="dashboard-metrics" aria-label="Totais da campanha">
        {([
          ["Membros ativos", o.members, "people"],
          ["Planos de leitura", o.plans, "cal"],
          ["Versões bíblicas ativas", o.editions, "book"],
        ] as const).map(([label, value, icon]) => (
          <div key={label}>
            <span className="box-icon"><Icon name={icon} /></span>
            <dt>{label}</dt>
            <dd>{value.toLocaleString("pt-BR")}</dd>
          </div>
        ))}
      </dl>
      {(activity.reading || activity.attendance) && <section className="dashboard-section" aria-labelledby="activity-title">
        <header className="dashboard-section-head">
          <div><h2 id="activity-title">Atividade da campanha</h2><p className="subtle">Registros diários no período selecionado.</p></div>
          <nav className="dashboard-period" aria-label="Período dos gráficos">
            {([7, 30] as const).map((days) => <Link key={days} href={`/?dias=${days}`} scroll={false} aria-current={days === period ? "true" : undefined}>{days} dias</Link>)}
          </nav>
        </header>
        <div className="dashboard-charts">
          {activity.reading && <ActivityChart id="reading" title="Capítulos lidos" detail="Leituras dos planos, por data do registro" points={activity.reading} />}
          {activity.attendance && <ActivityChart id="attendance" title="Presenças na EBD" detail="Check-ins por data do encontro" points={activity.attendance} />}
        </div>
      </section>}
      {tiles.length > 0 && <section className="dashboard-section dashboard-shortcuts" aria-labelledby="shortcuts-title">
        <h2 id="shortcuts-title">Atalhos de gestão</h2>
        <div className="admin-grid">
          {tiles.map((t) => <Tile key={t.href} href={t.href} title={t.title} detail={t.detail} icon={t.icon} />)}
        </div>
      </section>}
      <BibleStatus status={bible} last={last as never} canTest={can(user.roles, "versions:manage")} />
    </>
  );
}
