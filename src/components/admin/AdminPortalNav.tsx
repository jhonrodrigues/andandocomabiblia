"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Icon, type IconName } from "@/components/ui/Icon";
import { can, type Capability } from "@/modules/accounts/permissions";
import type { Role } from "@prisma/client";

const SECTIONS: { key: string; label: string; href: string; icon: IconName; cap: Capability }[] = [
  { key: "overview", label: "Visão geral", href: "/", icon: "home", cap: "admin:access" },
  { key: "plans", label: "Planos", href: "/planos", icon: "cal", cap: "plan:manage" },
  { key: "content", label: "Conteúdo diário", href: "/conteudo", icon: "leaf", cap: "plan:manage" },
  { key: "pastor-days", label: "Meus dias", href: "/meus-dias", icon: "leaf", cap: "content:write" },
  { key: "community", label: "Comunidade", href: "/comunidade", icon: "people", cap: "plan:manage" },
  { key: "comments", label: "Comentários", href: "/comentarios", icon: "comment", cap: "plan:manage" },
  { key: "notifications", label: "Notificações", href: "/notificacoes", icon: "bell", cap: "plan:manage" },
  { key: "versions", label: "Versões", href: "/versoes", icon: "book", cap: "versions:manage" },
  { key: "ebd", label: "EBD", href: "/ebd", icon: "ebd", cap: "ebd:read" },
  { key: "lessons", label: "Aulas", href: "/aulas", icon: "book", cap: "ebd:lessons" },
  { key: "members", label: "Membros", href: "/membros", icon: "chart", cap: "progress:read" },
  { key: "access", label: "Acessos", href: "/acessos", icon: "gear", cap: "users:manage" },
];

function keyFor(path: string) {
  if (path === "/" || path === "/admin") return "overview";
  if (path === "/planos" || path.startsWith("/admin/planos")) return "plans";
  if (path === "/conteudo" || path.startsWith("/admin/conteudo")) return "content";
  if (path === "/meus-dias" || path.startsWith("/meus-dias/") || path.startsWith("/admin/meus-dias")) return "pastor-days";
  if (path === "/comunidade" || path.startsWith("/admin/comunidade")) return "community";
  if (path === "/comentarios" || path.startsWith("/admin/comentarios")) return "comments";
  if (path === "/notificacoes" || path.startsWith("/admin/notificacoes")) return "notifications";
  if (path === "/versoes" || path.startsWith("/admin/versoes")) return "versions";
  if (path === "/ebd" || path.startsWith("/ebd/") || path.startsWith("/admin/ebd")) return "ebd";
  if (path === "/aulas" || path.startsWith("/aulas/") || path.startsWith("/admin/aulas")) return "lessons";
  if (path === "/membros" || path.startsWith("/membros/") || path.startsWith("/admin/membros")) return "members";
  if (path === "/acessos" || path.startsWith("/admin/acessos")) return "access";
  return "";
}

function Links({ roles, active, mobile, onNavigate }: { roles: Role[]; active: string; mobile?: boolean; onNavigate?: () => void }) {
  return (
    <nav className="portal-nav" aria-label="Navegação do portal">
      <span className="portal-nav-heading">OPERAÇÃO</span>
      {SECTIONS.filter((s) => can(roles, s.cap)).map((s) => (
        <Link key={s.key} href={s.href} aria-current={active === s.key ? "page" : undefined} onClick={(event) => {
          if (mobile) event.currentTarget.closest("details")?.removeAttribute("open");
          onNavigate?.();
        }}>
          <Icon name={s.icon} />
          <span>{s.label}</span>
        </Link>
      ))}
    </nav>
  );
}

export function AdminPortalNav({ roles, mobile = false, onNavigate }: { roles: Role[]; mobile?: boolean; onNavigate?: () => void }) {
  const path = usePathname();
  return <Links roles={roles} active={keyFor(path)} mobile={mobile} onNavigate={onNavigate} />;
}
