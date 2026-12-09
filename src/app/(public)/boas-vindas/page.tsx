import Image from "next/image";
import type { Metadata } from "next";
import { LinkButton } from "@/components/ui/primitives";

export const metadata: Metadata = { title: "Boas-vindas" };

export default function WelcomePage() {
  return (
    <section className="panel dark welcome-card">
      <Image className="theme-mark" src="/assets/Simbolo.webp" alt="" width={92} height={92} unoptimized />
      <span className="label">Andando com a Bíblia 2027</span>
      <h1 className="space">Um ano caminhando pela Palavra</h1>
      <p className="space">Acompanhe a leitura da igreja, assista à reflexão do dia e estude com a gente na EBD.</p>
      <div className="actions">
        <LinkButton href="/cadastro" icon="arrow">
          Começar a jornada
        </LinkButton>
        <LinkButton href="/entrar" kind="secondary">
          Já tenho conta
        </LinkButton>
      </div>
    </section>
  );
}
