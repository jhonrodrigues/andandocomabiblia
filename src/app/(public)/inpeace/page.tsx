import type { Metadata } from "next";
import { AuthForm } from "@/components/auth/AuthForm";
import { PageHead } from "@/components/ui/primitives";

export const metadata: Metadata = { title: "Entrar" };

export default async function InpeacePage({ searchParams }: { searchParams: Promise<{ next?: string }> }) {
  const { next } = await searchParams;
  return <>
    <PageHead title="Entrar" detail="Use o e-mail e a senha do cadastro que você usa para acessar sua carteirinha de membro." back="/entrar" />
    <AuthForm mode="inpeace" next={next} />
    <p className="subtle space"><a href="/cadastro">Ainda não tenho cadastro</a> · <a href="/esqueci-senha">Esqueci minha senha</a></p>
  </>;
}
