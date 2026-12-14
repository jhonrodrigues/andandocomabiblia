import Link from "next/link";
import type { Metadata } from "next";
import { AdminHead } from "@/components/admin/AdminHead";
import { AdminPagination } from "@/components/admin/AdminPagination";
import { campaignToday } from "@/lib/campaign";
import { requirePageCapability } from "@/modules/accounts/guards";
import { db } from "@/lib/db";
import { listMemberProgressPage, memberFilterSchema } from "@/modules/admin/members";
import { SLOT_LABEL } from "@/modules/ebd/service";

export const metadata: Metadata = { title: "Progresso dos membros" };

export default async function AdminMembers({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const user = await requirePageCapability("progress:read");
  const sp = await searchParams;
  const parsed = memberFilterSchema.safeParse({ q: sp.q || undefined, from: sp.from || undefined, to: sp.to || undefined, planId: sp.planId || undefined, slot: sp.slot || undefined });
  const filter = parsed.success ? parsed.data : {};
  const sort = sp.ordem === "name-desc" || sp.ordem === "recent" || sp.ordem === "oldest" ? sp.ordem : "name-asc";
  const [{ rows, pagination }, plans] = await Promise.all([listMemberProgressPage(filter, campaignToday(), sp.pagina, sort), db.readingPlan.findMany({ where: { publishedRevisionId: { not: null } }, select: { id: true, title: true } })]);
  return (
    <>
      <AdminHead
        user={user}
        section="membros"
        title="Progresso dos membros"
        detail="Veja leituras concluídas, sequência e presenças na EBD."
      />
      <section className="panel">
        <form action="/membros" method="get" role="search">
          <div className="actions">
            <label className="field" style={{ marginTop: 0 }}>
              Buscar pelo nome
              <input name="q" type="search" defaultValue={filter.q} maxLength={60} />
            </label>
            <label className="field" style={{ marginTop: 0 }}>
              De
              <input name="from" type="date" defaultValue={filter.from} />
            </label>
            <label className="field" style={{ marginTop: 0 }}>
              Até
              <input name="to" type="date" defaultValue={filter.to} />
            </label>
            <label className="field" style={{ marginTop: 0 }}>
              Plano
              <select name="planId" defaultValue={filter.planId ?? ""}>
                <option value="">Plano atual</option>
                {plans.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.title}
                  </option>
                ))}
              </select>
            </label>
            <label className="field" style={{ marginTop: 0 }}>
              Turma (EBD)
              <select name="slot" defaultValue={filter.slot ?? ""}>
                <option value="">Todas</option>
                <option value="MORNING">{SLOT_LABEL.MORNING}</option>
                <option value="EVENING">{SLOT_LABEL.EVENING}</option>
              </select>
            </label>
            <label className="field" style={{ marginTop: 0 }}>
              Ordenar por
              <select name="ordem" defaultValue={sort}>
                <option value="name-asc">Nome: A–Z</option>
                <option value="name-desc">Nome: Z–A</option>
                <option value="recent">Cadastros mais recentes</option>
                <option value="oldest">Cadastros mais antigos</option>
              </select>
            </label>
            <button className="btn primary" type="submit" style={{ alignSelf: "end" }}>
              Buscar
            </button>
          </div>
        </form>
        <p className="subtle space">Leitura do plano publicado e presenças na EBD, com filtro por período, plano e turma. Acesso restrito à administração e à coordenação.</p>
        {rows.length ? (
          <div className="admin-table-wrap" tabIndex={0} role="region" aria-label="Tabela rolável">
            <table className="admin-table">
              <thead>
                <tr>
                  <th>Membro</th>
                  <th>Capítulos</th>
                  <th>Dias concluídos</th>
                  <th>Sequência atual</th>
                  <th>Melhor sequência</th>
                  <th>EBD</th>
                  <th>Devocionais</th>
                  <th>Medalhas</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((p) => (
                  <tr key={p.id}>
                    <td>
                      <Link className="chip" href={`/membros/${p.id}`}>
                        {p.name}
                      </Link>
                    </td>
                    <td>{p.chapters}</td>
                    <td>{p.days}</td>
                    <td>{p.streak} dias</td>
                    <td>{p.bestStreak} dias</td>
                    <td>{p.presences}</td>
                    <td>{p.devotionals}</td>
                    <td>{p.medals}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <p className="empty space">Nenhum membro encontrado.</p>
        )}
        <AdminPagination path="/membros" filters={{ ...filter, ordem: sort }} pagination={pagination} />
      </section>
    </>
  );
}
