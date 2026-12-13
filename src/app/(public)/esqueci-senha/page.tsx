import { MemberOnboardingForm } from "@/components/auth/MemberOnboardingForm";
import { PageHead } from "@/components/ui/primitives";

export const metadata = { title: "Recuperar senha" };

export default function RecoveryPage() {
  return <>
    <PageHead title="Recuperar senha" detail="Informe o e-mail que você usa no cadastro de membro." back="/entrar" />
    <MemberOnboardingForm recovery />
  </>;
}
