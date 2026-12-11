// Seed LOCAL de desenvolvimento: contas, edições de desenvolvimento e plano 2027 completo (folheto).
// Credenciais vêm do ambiente (.env). Recusa rodar em produção.
// Executar com: npm run db:seed   (usa --conditions=react-server para reaproveitar os serviços do servidor)
import "dotenv/config";
import { PrismaClient, type Role } from "@prisma/client";
import { hashPassword } from "../src/modules/accounts/password";
import { createPlan, importReferenceCalendar, publishDraft } from "../src/modules/plans/service";

const db = new PrismaClient();

function required(name: string): string {
  const v = process.env[name]?.trim();
  if (!v) throw new Error(`Defina ${name} no .env (veja .env.example).`);
  return v;
}

async function upsertUser(prefix: string, roles: Role[]) {
  const email = required(`${prefix}_EMAIL`).toLowerCase();
  const password = required(`${prefix}_PASSWORD`);
  const name = required(`${prefix}_NAME`);
  return db.user.upsert({
    where: { email },
    create: { email, name, roles, passwordHash: await hashPassword(password) },
    // Re-executar o seed realinha senha e perfis com o .env atual.
    update: { name, roles, isActive: true, passwordHash: await hashPassword(password) },
  });
}

async function main() {
  if (process.env.NODE_ENV === "production") {
    throw new Error("O seed de desenvolvimento não roda em produção. Use o provisionamento de produção.");
  }

  const admin = await upsertUser("SEED_ADMIN", ["MEMBER", "ADMIN"]);
  const member = await upsertUser("SEED_MEMBER", ["MEMBER"]);
  const member2 = await upsertUser("SEED_MEMBER2", ["MEMBER"]);
  await upsertUser("SEED_COORDINATOR", ["MEMBER", "COORDINATOR"]);

  // Edições de DESENVOLVIMENTO. A autorização de uso ainda precisa ser confirmada pelo responsável;
  // o catálogo editorial definitivo é entregue na Etapa 3.
  const sourceNote = "Edição de desenvolvimento. Autorização de uso pendente de confirmação.";
  await db.bibleEdition.upsert({
    where: { code: "ARA" },
    create: { code: "ARA", name: "Almeida Revista e Atualizada", sourceId: "ARA", isActive: true, isDefault: true, sourceNote },
    update: {},
  });
  // NAA no lugar da NVI: o Bolls bloqueia o texto da NVI, então ela não serve nem para desenvolvimento.
  await db.bibleEdition.upsert({
    where: { code: "NAA" },
    create: { code: "NAA", name: "Nova Almeida Atualizada", sourceId: "NAA", isActive: true, isDefault: false, sourceNote },
    update: {},
  });

  let plan = await db.readingPlan.findUnique({ where: { slug: "andando-com-a-biblia-2027" } });
  if (!plan) {
    plan = await createPlan({ title: "Andando com a Bíblia 2027", startDate: "2027-01-01" }, admin.id);
  }

  // SEED_PUBLISH_FIRST_WEEK: nome antigo, mantido para .env existentes.
  const publishPlan = (process.env.SEED_PUBLISH_PLAN ?? process.env.SEED_PUBLISH_FIRST_WEEK) === "true";
  if (publishPlan && !plan.publishedRevisionId) {
    await importReferenceCalendar(plan.id, admin.id);
    await publishDraft(plan.id, admin.id);
    plan = await db.readingPlan.findUniqueOrThrow({ where: { id: plan.id } });
  }

  if (process.env.SEED_DEMO_PROGRESS === "true" && plan.publishedRevisionId) {
    // Progresso demonstrativo da Ana (dia 1 completo e 1 capítulo do dia 2) para o painel ter dados.
    const rows = await db.planRevisionChapter.findMany({
      where: { revisionId: plan.publishedRevisionId },
      orderBy: [{ date: "asc" }, { position: "asc" }],
    });
    const dates = [...new Set(rows.map((r) => r.date.getTime()))].sort().slice(0, 2);
    const picks = rows.filter((r) => r.date.getTime() === dates[0]).concat(rows.filter((r) => r.date.getTime() === dates[1]).slice(0, 1));
    for (const r of picks) {
      await db.readingProgress.upsert({
        where: { userId_planId_date_bookId_chapter: { userId: member2.id, planId: plan.id, date: r.date, bookId: r.bookId, chapter: r.chapter } },
        create: { userId: member2.id, planId: plan.id, date: r.date, bookId: r.bookId, chapter: r.chapter },
        update: {},
      });
    }
  }

  console.log(
    `Seed concluído: admin=${admin.email}, membros=${member.email}, ${member2.email}; plano publicado=${!!plan.publishedRevisionId}.`,
  );
}

main()
  .catch((e) => {
    console.error(e instanceof Error ? e.message : e);
    process.exit(1);
  })
  .finally(() => db.$disconnect());
