import type { Metadata } from "next";
import { AuthForm } from "@/components/auth/AuthForm";
import { PageHead } from "@/components/ui/primitives";

export const metadata: Metadata = { title: "Entrar" };

export default async function LoginPage({ searchParams }: { searchParams: Promise<{ next?: string }> }) {
  const { next } = await searchParams;
  return (
    <>
      <PageHead title="Entrar com InPeace" detail="Use o e-mail e a senha da sua conta InPeace." back="/boas-vindas" />
      <AuthForm mode="inpeace" next={next} />
      <p className="subtle space">Cadastro e recuperação de senha são realizados no InPeace.</p>
    </>
  );
}
