import type { Metadata } from "next";
import { AuthForm } from "@/components/auth/AuthForm";
import { PageHead } from "@/components/ui/primitives";

export const metadata: Metadata = { title: "Cadastro" };

export default async function RegisterPage({ searchParams }: { searchParams: Promise<{ next?: string }> }) {
  const { next } = await searchParams;
  return (
    <>
      <PageHead title="Crie seu perfil" detail="Cadastre-se para acompanhar sua leitura em 2027." back="/boas-vindas" />
      <AuthForm mode="register" next={next} />
    </>
  );
}
