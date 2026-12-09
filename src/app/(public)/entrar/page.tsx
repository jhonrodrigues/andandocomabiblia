import type { Metadata } from "next";
import { AuthForm } from "@/components/auth/AuthForm";
import { PageHead } from "@/components/ui/primitives";

export const metadata: Metadata = { title: "Entrar" };

export default async function LoginPage({ searchParams }: { searchParams: Promise<{ next?: string }> }) {
  const { next } = await searchParams;
  return (
    <>
      <PageHead title="Entre na sua conta" detail="Use o e-mail e a senha do seu cadastro." back="/boas-vindas" />
      <AuthForm mode="login" next={next} />
    </>
  );
}
