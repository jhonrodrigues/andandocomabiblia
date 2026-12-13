"use client";

import { install, useCanInstall, usePlatform } from "@/lib/install";

/** Instruções de instalação para o aparelho atual, com o botão nativo quando o navegador oferece. */
export function InstallSteps() {
  const platform = usePlatform();
  const canInstall = useCanInstall();

  if (!platform) return null;
  if (platform === "installed") return <p>O app já está instalado neste aparelho.</p>;
  if (platform === "inapp") return <p>Para instalar, abra este endereço no Safari (iPhone) ou no Chrome (Android).</p>;
  if (platform === "ios")
    return (
      <>
        <ol>
          <li>Toque em <b>Compartilhar</b> (o quadrado com a seta). Se não aparecer, toque em <b>⋯</b>.</li>
          <li>Escolha <b>Adicionar à Tela de Início</b>.</li>
          <li>Toque em <b>Adicionar</b>.</li>
        </ol>
        <p className="subtle">Depois, abra pelo novo ícone. Talvez seja preciso entrar de novo.</p>
      </>
    );
  if (canInstall)
    return (
      <>
        <p>Instale o app para abrir direto da tela inicial.</p>
        <button className="btn primary" type="button" onClick={() => void install()}>Instalar app</button>
      </>
    );
  return <p>Abra o menu <b>⋮</b> do navegador e escolha <b>Instalar app</b> ou <b>Adicionar à tela inicial</b>.</p>;
}
