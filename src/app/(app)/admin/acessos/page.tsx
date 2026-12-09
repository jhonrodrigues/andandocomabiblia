import type { Metadata } from "next";
import { AdminHead } from "@/components/admin/AdminHead";
import { UsersAdmin } from "@/components/admin/UsersAdmin";
import { requirePageCapability } from "@/modules/accounts/guards";
import { listUsers } from "@/modules/accounts/admin";
import { ASSIGNABLE_ROLES, ROLE_DESCRIPTIONS, ROLE_LABELS } from "@/modules/accounts/permissions";
import { registrationOpen } from "@/modules/settings";

export const metadata: Metadata = { title: "Perfis de acesso" };

export default async function AdminAccess({ searchParams }: { searchParams: Promise<{ q?: string }> }) {
  const user = await requirePageCapability("users:manage");
  const { q = "" } = await searchParams;
  const [users, open] = await Promise.all([listUsers(q), registrationOpen()]);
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
        <UsersAdmin users={users} registrationOpen={open} selfId={user.id} />
      </div>
    </>
  );
}
