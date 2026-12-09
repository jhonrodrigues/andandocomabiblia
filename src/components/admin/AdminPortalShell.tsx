import Image from "next/image";
import Link from "next/link";
import type { ReactNode } from "react";
import type { SessionUser } from "@/modules/accounts/session";
import { AdminLogoutButton } from "./AdminLogoutButton";
import { AdminPortalNav } from "./AdminPortalNav";

export function AdminPortalShell({ user, children }: { user: SessionUser; children: ReactNode }) {
  const appUrl = process.env.APP_URL || "/";
  return (
    <div className="portal-shell">
      <a href="#portal-main" className="skip-link">Ir para o conteúdo</a>
      <aside className="portal-rail" aria-label="Portal administrativo">
        <Link href="/" className="portal-brand" aria-label="Portal da equipe, visão geral">
          <Image src="/assets/Marca_Cabecalho.png" alt="Andando com a Bíblia" width={484} height={154} unoptimized priority />
        </Link>
        <div className="portal-brand-label">PORTAL DA EQUIPE</div>
        <AdminPortalNav roles={user.roles} />
        <div className="portal-rail-footer">
          <b>Andando com a Bíblia 2027</b>
          Lagoinha Alphaville
        </div>
      </aside>
      <div className="portal-work">
        <header className="portal-topbar">
          <div className="portal-topbar-title">
            <strong>Administração</strong>
            <span>Campanha 2027</span>
          </div>
          <details className="portal-mobile-menu">
            <summary aria-label="Abrir navegação do portal">Menu</summary>
            <div className="portal-mobile-drawer">
              <AdminPortalNav roles={user.roles} mobile />
            </div>
          </details>
          <div className="portal-account">
            <span className="portal-account-name">{user.name}</span>
            <span className="round profile" aria-hidden="true">{user.name.slice(0, 1).toUpperCase()}</span>
            <AdminLogoutButton />
          </div>
        </header>
        <main id="portal-main" className="portal-main" tabIndex={-1}>
          {children}
        </main>
        <footer className="portal-footer">
          <Link href={appUrl}>Abrir app do membro</Link>
          <span>Lagoinha Alphaville · Andando com a Bíblia 2027</span>
        </footer>
      </div>
    </div>
  );
}
