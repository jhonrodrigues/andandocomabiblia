import type { Role } from "@prisma/client";

export type Capability =
  | "admin:access" // entrar no painel administrativo
  | "plan:manage" // plano de leitura, conteúdo diário e comunidade
  | "progress:read" // progresso de leitura dos membros
  | "versions:manage" // catálogo de edições da Bíblia
  | "users:manage" // contas, perfis e senhas
  | "ebd:manage" // operar sessões e QR da EBD
  | "ebd:read"; // relatórios de presença

// Mapa único de permissões por perfil. Toda checagem no servidor passa por `can`.
const ROLE_CAPABILITIES: Record<Role, readonly Capability[]> = {
  MEMBER: [],
  ADMIN: ["admin:access", "plan:manage", "progress:read", "versions:manage", "users:manage", "ebd:manage", "ebd:read"],
  CONTENT: ["admin:access", "plan:manage"],
  COORDINATOR: ["admin:access", "progress:read", "ebd:read"],
  EBD_TEAM: ["admin:access", "ebd:manage", "ebd:read"],
};

export function can(roles: readonly Role[], capability: Capability): boolean {
  return roles.some((r) => ROLE_CAPABILITIES[r]?.includes(capability));
}

export const ROLE_LABELS: Record<Role, string> = {
  MEMBER: "Membro",
  ADMIN: "Administrador",
  CONTENT: "Conteúdo",
  EBD_TEAM: "Equipe EBD",
  COORDINATOR: "Coordenação",
};

export const ROLE_DESCRIPTIONS: Record<Role, string> = {
  MEMBER: "Ler, marcar capítulos, destacar e salvar versículos, confirmar presença na EBD",
  ADMIN: "Gerenciar a operação, usuários, perfis, versões da Bíblia, planos e EBD",
  CONTENT: "Gerenciar planos, devocionais, vídeos, versículos e comunidade",
  EBD_TEAM: "Gerenciar encontros, QRs e presenças dos horários atribuídos",
  COORDINATOR: "Consultar o progresso de leitura e a participação na EBD",
};

export const ASSIGNABLE_ROLES: Role[] = ["ADMIN", "CONTENT", "EBD_TEAM", "COORDINATOR"];
