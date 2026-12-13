"use client";

import "@/lib/install";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Icon, type IconName } from "@/components/ui/Icon";

const LINKS: { href: string; label: string; icon: IconName; key: string }[] = [
  { href: "/", label: "Início", icon: "home", key: "inicio" },
  { href: "/biblia", label: "Bíblia", icon: "book", key: "biblia" },
  { href: "/plano", label: "Planos", icon: "cal", key: "plano" },
  { href: "/ebd", label: "EBD", icon: "ebd", key: "ebd" },
  { href: "/perfil", label: "Perfil", icon: "user", key: "perfil" },
];

// Mesmo mapa do protótipo: telas filhas acendem o item do grupo (leitura/salvos → Bíblia etc.).
function activeKey(path: string): string {
  if (path === "/") return "inicio";
  const first = path.split("/")[1];
  switch (first) {
    case "biblia":
    case "leitura":
      return "biblia";
    case "plano":
      return "plano";
    case "ebd":
      return "ebd";
    case "perfil":
    case "jornada":
    case "conquistas":
    case "admin":
      return "perfil";
    default:
      return "inicio"; // vídeo, devocional, versículo, comunidade
  }
}

export function NavLinks({ id }: { id?: string }) {
  const active = activeKey(usePathname());
  return (
    <nav className="nav" aria-label="Navegação principal" id={id}>
      {LINKS.map((l) => (
        <Link key={l.key} href={l.href} aria-current={active === l.key ? "page" : undefined}>
          <Icon name={l.icon} />
          <span>{l.label}</span>
        </Link>
      ))}
    </nav>
  );
}
