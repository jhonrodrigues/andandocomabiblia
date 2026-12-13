import { Prisma } from "@prisma/client";
import { z } from "zod";
import { db } from "@/lib/db";
import { errorResponse, json, notFound, readJson, route } from "@/lib/http";
import { requireAdminApiCapability } from "@/modules/accounts/guards";
import { can } from "@/modules/accounts/permissions";

export const PUT = route<{ params: Promise<{ id: string }> }>(async (req, { params }) => {
  const actor = await requireAdminApiCapability("users:manage");
  const { id } = await params;
  const { adminInpeaceId } = z.object({ adminInpeaceId: z.string().trim().min(1).max(200).nullable() }).parse(await readJson(req, 4096));
  if (id === actor.id) return errorResponse(403, "self_link", "Peça a outro administrador para alterar seu vínculo.");
  try {
    return await db.$transaction(async (tx) => {
      const target = await tx.user.findUnique({ where: { id } });
      if (!target) throw notFound("Usuário");
      if (adminInpeaceId && !can(target.roles, "admin:access")) return errorResponse(403, "no_admin_access", "A conta não tem acesso à equipe.");
      await tx.user.update({ where: { id }, data: { adminInpeaceId } });
      await tx.session.deleteMany({ where: { userId: id, surface: "ADMIN" } });
      await tx.auditLog.create({ data: { actorId: actor.id, action: "user.admin_identity", entity: "User", entityId: id } });
      return json({ ok: true });
    });
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") return errorResponse(409, "link_conflict", "Esta identidade já está vinculada.");
    throw error;
  }
});
