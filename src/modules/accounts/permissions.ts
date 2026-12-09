import type { Role } from "@prisma/client";

export type Capability =
  | "admin:access" // entrar no painel administrativo
  | "plan:manage" // criar rascunho, editar e publicar o plano
  | "progress:read" // consultar progresso de leitura dos membros
  | "users:manage"; // ver/gerir perfis de acesso

// Mapa único de permissões por perfil. Toda checagem no servidor passa por `can`.
const ROLE_CAPABILITIES: Record<Role, readonly Capability[]> = {
  MEMBER: [],
  ADMIN: ["admin:access", "plan:manage", "progress:read", "users:manage"],
  CONTENT: ["admin:access", "plan:manage"],
  COORDINATOR: ["admin:access", "progress:read"],
  EBD_TEAM: [], // acessos de EBD entram na Etapa 2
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
