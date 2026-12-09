import type { Metadata } from "next";
import { AdminHead } from "@/components/admin/AdminHead";
import { requirePageCapability } from "@/modules/accounts/guards";

export const metadata: Metadata = { title: "Conteúdo diário" };

export default async function Page() {
  const user = await requirePageCapability("plan:manage");
  return (
    <>
      <AdminHead user={user} section="conteudo" title="Conteúdo diário" detail="Publique o conteúdo de cada data." />
      <section className="panel article" role="status">
        <span className="badge soon">Em breve</span>
        <h2 className="space">Devocional, vídeo e versículo por data</h2>
        <p>Esta área está prevista para uma etapa seguinte e ainda não está disponível no painel.</p>
      </section>
    </>
  );
}
