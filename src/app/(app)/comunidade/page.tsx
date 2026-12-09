import type { Metadata } from "next";
import { Icon } from "@/components/ui/Icon";
import { PageHead } from "@/components/ui/primitives";
import { requirePageUser } from "@/modules/accounts/guards";
import { getCommunity } from "@/modules/content/service";

export const metadata: Metadata = { title: "Comunidade" };

export default async function CommunityPage() {
  await requirePageUser();
  const c = await getCommunity();
  return (
    <>
      <PageHead title="Comunidade" detail="Caminhe com a Lagoinha Alphaville." back="/" />
      <section className="panel article">
        <h2>{c.title}</h2>
        <p>{c.description}</p>
        {c.url ? (
          <a className="btn primary space" href={c.url} target="_blank" rel="noopener noreferrer">
            Entrar na comunidade <Icon name="arrow" />
          </a>
        ) : (
          <p className="subtle">O convite oficial será disponibilizado pela igreja.</p>
        )}
      </section>
      <section className="panel article space">
        <h2>Momentos da campanha</h2>
        <p>
          <b>Leitura de 60 horas</b>
          <br />
          Um encontro dedicado à leitura da Palavra.
        </p>
        <p>
          <b>Bíblia manuscrita</b>
          <br />
          Uma experiência de escrita e leitura das Escrituras.
        </p>
      </section>
    </>
  );
}
