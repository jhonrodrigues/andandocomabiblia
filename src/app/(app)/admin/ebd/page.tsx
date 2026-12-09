import type { Metadata } from "next";
import { AdminHead } from "@/components/admin/AdminHead";
import { requirePageCapability } from "@/modules/accounts/guards";

export const metadata: Metadata = { title: "Encontros da EBD" };

export default async function Page() {
  const user = await requirePageCapability("users:manage");
  return (
    <>
      <AdminHead user={user} section="ebd" title="Encontros da EBD" detail="Gere um QR para a data e o horário do encontro." />
      <section className="panel article" role="status">
        <span className="badge soon">Em breve</span>
        <h2 className="space">QR de presença e relatórios da EBD</h2>
        <p>Esta área está prevista para uma etapa seguinte e ainda não está disponível no painel.</p>
      </section>
    </>
  );
}
