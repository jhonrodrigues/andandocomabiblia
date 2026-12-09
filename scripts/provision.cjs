/* eslint-disable @typescript-eslint/no-require-imports -- script CommonJS para rodar com node puro dentro da imagem */
// Provisionamento de produção (idempotente): cria/atualiza o administrador, a edição ARA e o plano em rascunho.
// Uso: ADMIN_EMAIL=... ADMIN_PASSWORD=... [ADMIN_NAME=...] node scripts/provision.cjs
// Rodar de novo com outra ADMIN_PASSWORD troca a senha do mesmo e-mail. Não cria contas de desenvolvimento.
const { PrismaClient } = require("@prisma/client");
const { randomBytes, scrypt } = require("node:crypto");
const { promisify } = require("node:util");
(async () => {
  const email = (process.env.ADMIN_EMAIL || "").trim().toLowerCase();
  const password = process.env.ADMIN_PASSWORD || "";
  const name = process.env.ADMIN_NAME || "Administração";
  if (!email.includes("@") || password.length < 8) throw new Error("Defina ADMIN_EMAIL e ADMIN_PASSWORD (mín. 8 caracteres).");
  const salt = randomBytes(16);
  const key = await promisify(scrypt)(password, salt, 64, { N: 16384, r: 8, p: 1 });
  const passwordHash = `scrypt$16384$8$1$${salt.toString("base64")}$${key.toString("base64")}`;
  const db = new PrismaClient();
  const user = await db.user.upsert({
    where: { email },
    create: { email, name, passwordHash, roles: ["MEMBER", "ADMIN"] },
    update: { name, passwordHash, roles: ["MEMBER", "ADMIN"], isActive: true },
  });
  await db.bibleEdition.upsert({
    where: { code: "ARA" },
    create: { code: "ARA", name: "Almeida Revista e Atualizada", sourceId: "ARA", isActive: true, isDefault: true, sourceNote: "Autorização de uso pendente de confirmação." },
    update: {},
  });
  let plan = await db.readingPlan.findUnique({ where: { slug: "andando-com-a-biblia-2027" } });
  if (!plan) {
    plan = await db.readingPlan.create({ data: { slug: "andando-com-a-biblia-2027", title: "Andando com a Bíblia 2027", startDate: new Date("2027-01-01T00:00:00Z") } });
    await db.planRevision.create({ data: { planId: plan.id, number: 1, status: "DRAFT", createdById: user.id } });
  }
  console.log("OK: admin", user.email, "| edição ARA | plano", plan.slug);
  await db.$disconnect();
})().catch((e) => { console.error("ERRO:", e.message); process.exit(1); });
