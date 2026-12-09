import Link from "next/link";
import type { ReactNode } from "react";
import { Icon } from "@/components/ui/Icon";
import { can, type Capability } from "@/modules/accounts/permissions";
import type { SessionUser } from "@/modules/accounts/session";

const SECTIONS: { key: string; label: string; href: string; cap: Capability }[] = [
  { key: "admin", label: "Visão geral", href: "/admin", cap: "admin:access" },
  { key: "planos", label: "Planos", href: "/admin/planos", cap: "plan:manage" },
  { key: "conteudo", label: "Conteúdo diário", href: "/admin/conteudo", cap: "plan:manage" },
  { key: "comunidade", label: "Comunidade", href: "/admin/comunidade", cap: "plan:manage" },
  { key: "versoes", label: "Versões", href: "/admin/versoes", cap: "users:manage" },
  { key: "ebd", label: "EBD", href: "/admin/ebd", cap: "users:manage" },
  { key: "membros", label: "Membros", href: "/admin/membros", cap: "progress:read" },
  { key: "acessos", label: "Acessos", href: "/admin/acessos", cap: "users:manage" },
];

export function AdminHead({
  user,
  section,
  title,
  detail,
}: {
  user: SessionUser;
  section: string;
  title: ReactNode;
  detail: string;
}) {
  return (
    <>
      <header className="admin-head">
        <div>
          <span className="label">Administração</span>
          <h1>{title}</h1>
          <p className="subtle">{detail}</p>
        </div>
        <Link href="/perfil" className="btn secondary">
          <Icon name="back" />
          Voltar ao app
        </Link>
      </header>
      <nav className="admin-nav" aria-label="Administração">
        {SECTIONS.filter((s) => can(user.roles, s.cap)).map((s) => (
          <Link key={s.key} href={s.href} className="chip" aria-current={section === s.key ? "page" : undefined}>
            {s.label}
          </Link>
        ))}
      </nav>
    </>
  );
}
