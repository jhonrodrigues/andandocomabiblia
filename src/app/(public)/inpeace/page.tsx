import type { Metadata } from "next";
import { AuthForm } from "@/components/auth/AuthForm";
import { PageHead } from "@/components/ui/primitives";

export const metadata: Metadata = { title: "Entrar com InPeace" };

export default async function InpeacePage({ searchParams }: { searchParams: Promise<{ next?: string }> }) {
  const { next } = await searchParams;
  return <>
    <PageHead title="Entrar com InPeace" detail="Use o e-mail e a senha da sua conta InPeace." back="/entrar" />
    <AuthForm mode="inpeace" next={next} />
    <p className="subtle space">Cadastro e recuperação de senha são realizados no InPeace.</p>
  </>;
}
