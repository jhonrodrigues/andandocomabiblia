import Link from "next/link";
import type { Metadata } from "next";
import { AdminHead } from "@/components/admin/AdminHead";
import { campaignToday } from "@/lib/campaign";
import { requirePageCapability } from "@/modules/accounts/guards";
import { listMemberProgress } from "@/modules/admin/members";

export const metadata: Metadata = { title: "Progresso dos membros" };

export default async function AdminMembers({ searchParams }: { searchParams: Promise<{ q?: string }> }) {
  const user = await requirePageCapability("progress:read");
  const { q = "" } = await searchParams;
  const rows = await listMemberProgress(q, campaignToday());
  return (
    <>
      <AdminHead
        user={user}
        section="membros"
        title="Progresso dos membros"
        detail="Veja leituras concluídas, sequência e presenças na EBD."
      />
      <section className="panel">
        <form action="/admin/membros" method="get" role="search">
          <div className="actions">
            <label className="field" style={{ marginTop: 0 }}>
              Buscar pelo nome
              <input name="q" type="search" defaultValue={q} maxLength={60} />
            </label>
            <button className="btn primary" type="submit" style={{ alignSelf: "end" }}>
              Buscar
            </button>
          </div>
        </form>
        <p className="subtle space">Dados de leitura do plano publicado. Acesso restrito à administração e à coordenação.</p>
        {rows.length ? (
          <div className="admin-table-wrap">
            <table className="admin-table">
              <thead>
                <tr>
                  <th>Membro</th>
                  <th>Capítulos</th>
                  <th>Dias concluídos</th>
                  <th>Sequência</th>
                  <th>EBD</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((p) => (
                  <tr key={p.id}>
                    <td>
                      <Link className="chip" href={`/admin/membros/${p.id}`}>
                        {p.name}
                      </Link>
                    </td>
                    <td>{p.chapters}</td>
                    <td>{p.days}</td>
                    <td>{p.streak} dias</td>
                    <td title="Disponível com o check-in da EBD">—</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <p className="empty space">Nenhum membro encontrado.</p>
        )}
      </section>
    </>
  );
}
