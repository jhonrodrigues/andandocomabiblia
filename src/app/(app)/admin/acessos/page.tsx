import type { Metadata } from "next";
import { AdminHead } from "@/components/admin/AdminHead";
import { requirePageCapability } from "@/modules/accounts/guards";
import { ROLE_LABELS } from "@/modules/accounts/permissions";

export const metadata: Metadata = { title: "Perfis de acesso" };

const ROWS = [
  ["Administrador", "Gerenciar a operação, usuários, perfis e versões da Bíblia"],
  ["Conteúdo", "Gerenciar planos, devocionais, vídeos, versículos e comunidade"],
  ["Equipe EBD", "Gerenciar encontros, QRs e presenças das aulas atribuídas"],
  ["Coordenação", "Consultar o progresso de leitura e a participação na EBD"],
];

export default async function AdminAccess() {
  const user = await requirePageCapability("users:manage");
  return (
    <>
      <AdminHead user={user} section="acessos" title="Perfis de acesso" detail="Permissões aplicadas no servidor." />
      <section className="panel admin-table-wrap">
        <table className="admin-table">
          <thead>
            <tr>
              <th>Perfil</th>
              <th>O que pode fazer</th>
            </tr>
          </thead>
          <tbody>
            {ROWS.map(([a, b]) => (
              <tr key={a}>
                <td>
                  <b>{a}</b>
                </td>
                <td>{b}</td>
              </tr>
            ))}
          </tbody>
        </table>
        <p className="subtle space">
          Seus perfis nesta conta: {user.roles.map((r) => ROLE_LABELS[r]).join(", ")}. A atribuição de perfis pela
          interface entra em uma próxima etapa; hoje os perfis são definidos no provisionamento.
        </p>
      </section>
    </>
  );
}
