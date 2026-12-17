import "server-only";
import { randomBytes } from "node:crypto";
import { z } from "zod";
import { Prisma, Role } from "@prisma/client";
import { db } from "@/lib/db";
import { HttpError, notFound } from "@/lib/http";
import { passwordSchema } from "./service";
import { hashPassword, verifyPassword } from "./password";
import { ASSIGNABLE_ROLES, can } from "./permissions";

export const rolesSchema = z.object({
  roles: z.array(z.nativeEnum(Role)).max(7),
  slots: z.array(z.enum(["MORNING", "EVENING"])).optional(),
});
export const activeSchema = z.object({ isActive: z.boolean() });
export const changePasswordSchema = z.object({ current: z.string().min(1).max(200), next: passwordSchema });

import { adminPagination } from "@/modules/admin/pagination";

export async function listUsersPage(query: string, page: unknown) {
  const q = query.trim().slice(0, 60);
  const where = q ? { OR: [{ name: { contains: q, mode: "insensitive" as const } }, { email: { contains: q, mode: "insensitive" as const } }] } : {};
  const pagination = adminPagination(await db.user.count({ where }), page);
  const users = await db.user.findMany({
    where,
    orderBy: [{ isActive: "desc" }, { name: "asc" }, { id: "asc" }],
    skip: pagination.skip,
    take: pagination.pageSize,
    select: { id: true, name: true, email: true, roles: true, isActive: true, createdAt: true, ebdAssignments: { select: { slot: true } } },
  });
  return { pagination, rows: users.map((u) => ({ ...u, slots: u.ebdAssignments.map((a) => a.slot), createdAt: u.createdAt.toISOString() })) };
}

async function activeAdminCount(excludingId?: string) {
  return db.user.count({ where: { isActive: true, roles: { has: "ADMIN" }, ...(excludingId ? { id: { not: excludingId } } : {}) } });
}

export async function setUserRoles(actorId: string, userId: string, input: z.infer<typeof rolesSchema>) {
  const target = await db.user.findUnique({ where: { id: userId } });
  if (!target) throw notFound("Usuário");
  // MEMBER sempre presente; os demais só dentro da lista atribuível.
  const roles = [...new Set<Role>(["MEMBER", ...input.roles.filter((r) => ASSIGNABLE_ROLES.includes(r))])];
  if (target.roles.includes("ADMIN") && !roles.includes("ADMIN") && (await activeAdminCount(userId)) === 0) {
    throw new HttpError(409, "last_admin", "Este é o único administrador ativo. Promova outra pessoa antes de remover o perfil.");
  }
  try {
    await db.$transaction(async (tx) => {
      const saved = await tx.user.update({ where: { id: userId }, data: { roles } });
      if (!can(target.roles, "admin:access") && can(roles, "admin:access") && !saved.adminInpeaceId) {
        if (saved.inpeaceId) {
          await tx.user.update({ where: { id: userId }, data: { adminInpeaceId: saved.inpeaceId } });
        } else if (process.env.ADMIN_INPEACE_ONLY === "true") {
          throw new HttpError(409, "membership_login_required", "Peça à pessoa para entrar no app com o cadastro da carteirinha antes de habilitar o portal.");
        }
      }
      if (input.slots) {
        await tx.ebdAssignment.deleteMany({ where: { userId } });
        if (roles.includes("EBD_TEAM") && input.slots.length) {
          await tx.ebdAssignment.createMany({ data: input.slots.map((slot) => ({ userId, slot })) });
        }
      }
      await tx.auditLog.create({ data: { actorId, action: "user.roles", entity: "User", entityId: userId, meta: { roles, slots: input.slots ?? null } } });
    });
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002" &&
      Array.isArray(error.meta?.target) && error.meta.target.includes("adminInpeaceId")) {
      throw new HttpError(409, "link_conflict", "Esta carteirinha já está vinculada a outra conta do portal.");
    }
    throw error;
  }
}

export async function setUserActive(actorId: string, userId: string, isActive: boolean) {
  const target = await db.user.findUnique({ where: { id: userId } });
  if (!target) throw notFound("Usuário");
  if (!isActive && target.roles.includes("ADMIN") && (await activeAdminCount(userId)) === 0) {
    throw new HttpError(409, "last_admin", "Este é o único administrador ativo e não pode ser desativado.");
  }
  await db.$transaction([
    db.user.update({ where: { id: userId }, data: { isActive } }),
    ...(isActive ? [] : [db.session.deleteMany({ where: { userId } })]),
    db.auditLog.create({ data: { actorId, action: isActive ? "user.activate" : "user.deactivate", entity: "User", entityId: userId } }),
  ]);
}

/** Gera uma senha temporária (mostrada uma única vez ao admin) e encerra as sessões da pessoa. */
export async function resetUserPassword(actorId: string, userId: string) {
  const target = await db.user.findUnique({ where: { id: userId } });
  if (!target) throw notFound("Usuário");
  const temp = `${randomBytes(9).toString("base64url")}`;
  await db.$transaction([
    db.user.update({ where: { id: userId }, data: { passwordHash: await hashPassword(temp) } }),
    db.session.deleteMany({ where: { userId } }),
    db.auditLog.create({ data: { actorId, action: "user.password_reset", entity: "User", entityId: userId } }),
  ]);
  return { temporaryPassword: temp };
}

export async function changeOwnPassword(userId: string, current: string, next: string, keepSessionTokenHash?: string) {
  const user = await db.user.findUniqueOrThrow({ where: { id: userId } });
  if (!(await verifyPassword(current, user.passwordHash))) {
    throw new HttpError(400, "wrong_password", "A senha atual não confere.");
  }
  await db.$transaction([
    db.user.update({ where: { id: userId }, data: { passwordHash: await hashPassword(next) } }),
    // Encerra as outras sessões; a atual continua.
    db.session.deleteMany({ where: { userId, ...(keepSessionTokenHash ? { tokenHash: { not: keepSessionTokenHash } } : {}) } }),
    db.auditLog.create({ data: { actorId: userId, action: "user.password_change", entity: "User", entityId: userId } }),
  ]);
}
