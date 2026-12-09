import type { Metadata } from "next";
import { AdminHead } from "@/components/admin/AdminHead";
import { Tile } from "@/components/ui/primitives";
import { getBibleProviderStatus } from "@/integrations/bible";
import { requirePageCapability } from "@/modules/accounts/guards";
import { can } from "@/modules/accounts/permissions";
import { adminOverview } from "@/modules/admin/members";

export const metadata: Metadata = { title: "Administração" };

export default async function AdminHome() {
  const user = await requirePageCapability("admin:access");
  const [o] = await Promise.all([adminOverview()]);
  const bible = getBibleProviderStatus();
  const tiles = [
    { href: "/admin/planos", title: "Planos de leitura", detail: "Datas, capítulos e publicação", icon: "cal" as const, cap: "plan:manage" as const },
    { href: "/admin/conteudo", title: "Conteúdo diário", detail: "Devocional, vídeo e versículo", icon: "leaf" as const, cap: "plan:manage" as const, soon: true },
    { href: "/admin/ebd", title: "Encontros da EBD", detail: "Gerar QR e acompanhar presenças", icon: "ebd" as const, cap: "users:manage" as const, soon: true },
    { href: "/admin/membros", title: "Progresso dos membros", detail: "Leituras concluídas e check-ins", icon: "chart" as const, cap: "progress:read" as const },
    { href: "/admin/versoes", title: "Versões da Bíblia", detail: "Catálogo, fonte e edição padrão", icon: "book" as const, cap: "users:manage" as const, soon: true },
    { href: "/admin/comunidade", title: "Comunidade", detail: "Editar o convite do WhatsApp", icon: "people" as const, cap: "plan:manage" as const, soon: true },
  ].filter((t) => can(user.roles, t.cap));

  return (
    <>
      <AdminHead user={user} section="admin" title="Painel administrativo" detail="Gerencie a campanha e acompanhe a participação." />
      <div className="stats">
        {[
          ["Planos", o.plans],
          ["Versões ativas", o.editions],
          ["Membros", o.members],
        ].map(([label, value]) => (
          <div className="stat" key={label}>
            <strong>{value}</strong>
            <span className="subtle">{label}</span>
          </div>
        ))}
      </div>
      <div className="admin-grid space">
        {tiles.map((t) => (
          <Tile key={t.href} href={t.href} title={t.title} detail={t.detail} icon={t.icon} soon={t.soon} />
        ))}
      </div>
      <section className="panel space integration" aria-label="Integração da Bíblia">
        <div className="admin-meta">
          <h2 className="heading">Integração da API bíblica</h2>
          <span className="badge">{bible.configured ? (bible.simulated ? "Texto simulado" : "Configurada") : "Não configurada"}</span>
        </div>
        <dl>
          <dt>Provedor</dt>
          <dd>{bible.provider ?? "—"}</dd>
          <dt>Servidor</dt>
          <dd>{bible.baseUrlHost ?? "—"}</dd>
          <dt>Token no servidor</dt>
          <dd>{bible.authConfigured ? "Configurado" : "Ausente"}</dd>
          <dt>Contrato validado</dt>
          <dd>Pendente · rode npm run bible:smoke com a configuração real</dd>
        </dl>
        {bible.simulated ? (
          <p className="status">O leitor está usando o servidor de teste local. O texto exibido NÃO vem da API bíblica real.</p>
        ) : null}
      </section>
    </>
  );
}
