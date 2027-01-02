import Image from "next/image";
import Link from "next/link";
import { Suspense, type ReactNode } from "react";
import { Icon } from "@/components/ui/Icon";
import { NavLinks } from "./NavLinks";

const Brand = ({ rail }: { rail?: boolean }) => (
  <Link href="/" className="brand" aria-label="Andando com a Bíblia, início">
    <Image
      src="/assets/Marca_Cabecalho.png"
      alt="Andando com a Bíblia"
      width={484}
      height={154}
      unoptimized
      priority
      style={rail ? { width: 150, height: "auto" } : { width: 127, height: "auto" }}
    />
  </Link>
);

/** Estrutura do protótipo: trilho lateral no desktop, barra superior e navegação inferior no celular. */
export function AppShell({ user, children }: { user: { name: string } | null; children: ReactNode }) {
  return (
    <div className="shell">
      <a className="skip-link" href="#app">
        Ir para o conteúdo
      </a>
      <aside className="rail">
        <Brand rail />
        {user ? <Suspense><NavLinks /></Suspense> : null}
        <p className="rail-note">
          <b>Plano de leitura 2027</b>Lagoinha Alphaville
        </p>
      </aside>
      <div className="work">
        <header className="top">
          <Brand />
          <p>Plano de leitura 2027 · Lagoinha Alphaville</p>
          {user ? (
            <div className="top-actions">
              <Link href="/perfil/lembretes" className="round" aria-label="Lembretes">
                <Icon name="bell" />
              </Link>
              <Link href="/perfil" className="round profile" aria-label="Meu perfil">
                {user.name.slice(0, 1).toUpperCase()}
              </Link>
            </div>
          ) : null}
        </header>
        <main id="app" tabIndex={-1}>
          {children}
        </main>
      </div>
      {user ? (
        <div className="bottom" id="bottom-nav">
          <Suspense><NavLinks compact /></Suspense>
        </div>
      ) : null}
    </div>
  );
}
