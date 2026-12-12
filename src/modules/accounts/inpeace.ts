import "server-only";
import { Prisma } from "@prisma/client";
import { db } from "@/lib/db";
import { HttpError } from "@/lib/http";
import { registrationOpen } from "@/modules/settings";
import type { loginInpeace } from "@/integrations/inpeace";

type Identity = Awaited<ReturnType<typeof loginInpeace>>;
const conflict = () => new HttpError(409, "account_conflict", "Já existe uma conta com este e-mail. Fale com a equipe da igreja.");

export async function provisionInpeaceUser(identity: Identity) {
  const existing = await db.user.findUnique({ where: { inpeaceId: identity.id_inpeace } });
  if (existing) {
    if (!existing.isActive) throw new HttpError(403, "account_inactive", "Conta indisponível. Fale com a equipe da igreja.");
    if (existing.inpeacePessoaId && identity.pessoa_id && existing.inpeacePessoaId !== identity.pessoa_id) throw conflict();
    if (!existing.inpeacePessoaId && identity.pessoa_id) {
      try {
        return await db.user.update({ where: { id: existing.id }, data: { inpeacePessoaId: identity.pessoa_id } });
      } catch (error) {
        if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") throw conflict();
        throw error;
      }
    }
    return existing;
  }
  if (!(await registrationOpen())) throw new HttpError(403, "registration_closed", "Os cadastros estão fechados no momento. Fale com a equipe da igreja.");
  try {
    return await db.user.create({ data: {
      email: identity.email, name: identity.nome, passwordHash: "inpeace-only",
      inpeaceId: identity.id_inpeace, inpeacePessoaId: identity.pessoa_id, roles: ["MEMBER"],
    } });
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") throw conflict();
    throw error;
  }
}
