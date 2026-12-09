import type { Metadata } from "next";
import { AdminHead } from "@/components/admin/AdminHead";
import { requirePageCapability } from "@/modules/accounts/guards";

export const metadata: Metadata = { title: "Versões da Bíblia" };

export default async function Page() {
  const user = await requirePageCapability("users:manage");
  return (
    <>
      <AdminHead user={user} section="versoes" title="Versões da Bíblia" detail="Gerencie as fontes, a disponibilidade e a versão padrão." />
      <section className="panel article" role="status">
        <span className="badge soon">Em breve</span>
        <h2 className="space">Catálogo editorial de versões</h2>
        <p>Esta área está prevista para uma etapa seguinte e ainda não está disponível no painel.</p>
      </section>
    </>
  );
}
