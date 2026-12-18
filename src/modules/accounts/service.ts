import "server-only";
import { z } from "zod";
import { Prisma } from "@prisma/client";
import { db } from "@/lib/db";
import { HttpError } from "@/lib/http";
import { registrationOpen } from "@/modules/settings";
import { ASSIGNABLE_ROLES } from "./permissions";
import { dummyHash, hashPassword, verifyPassword } from "./password";

export const emailSchema = z.string().trim().toLowerCase().email().max(160);
export const passwordSchema = z.string().min(8, "A senha precisa ter ao menos 8 caracteres.").max(200);

export const loginSchema = z.object({ email: emailSchema, password: z.string().min(1).max(200) });
export const registerSchema = z.object({
  name: z.string().trim().min(1).max(30),
  email: emailSchema,
  password: passwordSchema,
});

export async function authenticate(email: string, password: string) {
  const user = await db.user.findUnique({ where: { email } });
  const hash = user?.passwordHash ?? (await dummyHash());
  const ok = await verifyPassword(password, hash);
  if (!user || !ok || !user.isActive) return null;
  return user;
}

export async function registerMember(input: z.infer<typeof registerSchema>) {
  if (!(await registrationOpen())) {
    throw new HttpError(403, "registration_closed", "Os cadastros estão fechados no momento. Fale com a equipe da igreja.");
  }
  try {
    return await db.user.create({
      data: {
        email: input.email,
        name: input.name,
        passwordHash: await hashPassword(input.password),
        roles: ["MEMBER"], // auto-cadastro nunca concede perfis administrativos
      },
    });
  } catch (err) {
    if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === "P2002") {
      throw new HttpError(409, "email_taken", "Este e-mail já está cadastrado. Entre na sua conta.");
    }
    throw err;
  }
}

export async function updateProfileName(userId: string, name: string) {
  return db.user.update({ where: { id: userId }, data: { name } });
}

/** Exclusão pedida pelo próprio membro. Leituras, notas, presenças e comentários saem em cascata; o cadastro da igreja não é alterado. */
export async function deleteOwnAccount(userId: string, email: string) {
  // A equipe fica de fora: a exclusão levaria junto a escala de pastores ou o último administrador.
  const { count } = await db.user.deleteMany({ where: { id: userId, NOT: { roles: { hasSome: ASSIGNABLE_ROLES } } } });
  if (!count) throw new HttpError(409, "team_account", "Esta conta faz parte da equipe. Peça à administração para retirar seus perfis e tente de novo.");
  await db.rateLimitHit.deleteMany({ where: { OR: [{ key: { contains: userId } }, { key: { endsWith: `:${email}` } }] } });
}
