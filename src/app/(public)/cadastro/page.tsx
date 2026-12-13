import { MemberOnboardingForm } from "@/components/auth/MemberOnboardingForm";
import { PageHead } from "@/components/ui/primitives";

export const metadata = { title: "Cadastro de membro" };

export default function CadastroPage() {
  return <>
    <PageHead title="Cadastro de membro" detail="Já usa a carteirinha? Entre com seu cadastro atual. Use este formulário apenas se ainda não tiver cadastro." back="/entrar" />
    <MemberOnboardingForm />
  </>;
}
