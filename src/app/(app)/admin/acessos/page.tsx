import type { Metadata } from "next";
import { AdminHead } from "@/components/admin/AdminHead";
import { AdminPagination } from "@/components/admin/AdminPagination";
import { UsersAdmin } from "@/components/admin/UsersAdmin";
import { requirePageCapability } from "@/modules/accounts/guards";
import { listUsersPage } from "@/modules/accounts/admin";
import { ASSIGNABLE_ROLES, ROLE_DESCRIPTIONS, ROLE_LABELS } from "@/modules/accounts/permissions";
import { registrationOpen } from "@/modules/settings";

export const metadata: Metadata = { title: "Perfis de acesso" };

export default async function AdminAccess({ searchParams }: { searchParams: Promise<{ q?: string | string[]; pagina?: string | string[] }> }) {
  const user = await requirePageCapability("users:manage");
  const { q: query, pagina } = await searchParams;
  const q = typeof query === "string" ? query.trim().slice(0, 60) : "";
  const [{ rows: users, pagination }, open] = await Promise.all([listUsersPage(q, pagina), registrationOpen()]);
  return (
    <>
      <AdminHead user={user} section="acessos" title="Perfis de acesso" detail="Contas, perfis e senhas. Permissões aplicadas no servidor." />
      <section className="panel admin-table-wrap" tabIndex={0} role="region" aria-label="Tabela rolável">
        <table className="admin-table">
          <thead>
            <tr>
              <th>Perfil</th>
              <th>O que pode fazer</th>
            </tr>
          </thead>
          <tbody>
            {ASSIGNABLE_ROLES.map((r) => (
              <tr key={r}>
                <td>
                  <b>{ROLE_LABELS[r]}</b>
                </td>
                <td>{ROLE_DESCRIPTIONS[r]}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>
      <div className="space">
        <UsersAdmin key={`${q}:${pagination.page}`} users={users} registrationOpen={open} selfId={user.id} query={q}>
          <AdminPagination path="/acessos" filters={{ q }} pagination={pagination} />
        </UsersAdmin>
      </div>
    </>
  );
}
