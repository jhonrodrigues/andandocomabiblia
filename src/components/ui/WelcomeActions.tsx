"use client";

import { LinkButton } from "@/components/ui/primitives";
import { usePlatform } from "@/lib/install";
import { storeLink } from "@/lib/store-link";

/** No celular com app publicado, oferece o app primeiro e mantém o acesso pelo navegador. */
export function WelcomeActions() {
  const platform = usePlatform();
  const link = platform && storeLink(platform, navigator.userAgent);

  if (!link) return <LinkButton href="/entrar" icon="arrow">Entrar ou criar cadastro</LinkButton>;
  return (
    <>
      <a className="btn primary" href={link}>Abrir no aplicativo</a>
      <LinkButton href="/entrar" kind="secondary">Entrar ou criar cadastro pelo navegador</LinkButton>
    </>
  );
}
