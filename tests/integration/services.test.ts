import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { db } from "@/lib/db";
import { fromDateOnly } from "@/lib/dates";
import { hashPassword } from "@/modules/accounts/password";
import { setBibleProviderForTests } from "@/integrations/bible";
import { BibleProviderError, type BibleProvider } from "@/integrations/bible/types";
import { getChapter } from "@/modules/bible/service";
import { deletePlan, getCurrentPublishedPlan } from "@/modules/plans/service";
import { getMemberProgress, markChapter, unmarkChapter } from "@/modules/reading/progress";
import { listMemberProgress } from "@/modules/admin/members";
import {
  listHighlights, listSavedForChapter, removeSaved, saveVerse, setHighlights, updateSavedNote,
} from "@/modules/reading/personal";

// Integração com o PostgreSQL local. O provedor bíblico é SEMPRE simulado e isolado aqui.
const TAG = `itest-${Date.now()}`;
let userA = "", userB = "";
const DATE = "2027-01-03";

const fake = (overrides: Partial<BibleProvider> = {}): BibleProvider => ({
  id: "bolls-compatible",
  simulated: true,
  listBooks: async () => [],
  getChapter: async () => ({ verses: [
    { verse: 2, text: "segundo <i>verso</i>" },
    { verse: 1, text: "primeiro verso" },
    { verse: 1, text: "duplicado" },
  ] }),
  ...overrides,
});

beforeAll(async () => {
  const plan = await getCurrentPublishedPlan();
  if (!plan) throw new Error("Rode `npm run db:seed` com SEED_PUBLISH_PLAN=true antes dos testes.");
  const hash = await hashPassword("senha-de-teste-123");
  userA = (await db.user.create({ data: { email: `${TAG}-a@test.local`, name: `${TAG} A`, passwordHash: hash } })).id;
  userB = (await db.user.create({ data: { email: `${TAG}-b@test.local`, name: `${TAG} B`, passwordHash: hash } })).id;
});

afterAll(async () => {
  setBibleProviderForTests(undefined);
  await db.user.deleteMany({ where: { email: { startsWith: TAG } } });
  await db.$disconnect();
});

describe("plano publicado", () => {
  it("o membro vê o ano publicado com Gênesis 5, Gênesis 6 e Mateus 2 em 3 de janeiro", async () => {
    const plan = await getCurrentPublishedPlan();
    expect(plan!.days.map((d) => d.date)).toHaveLength(365);
    const d3 = plan!.days.find((d) => d.date === DATE)!;
    expect(d3.chapters.map((c) => c.reference)).toEqual(["Gênesis 5", "Gênesis 6", "Mateus 2"]);
  });

  it("rascunho não aparece para o membro até a publicação", async () => {
    const plan = await db.readingPlan.findFirstOrThrow({ where: { isCurrent: true } });
    const draft = await db.planRevision.create({ data: { planId: plan.id, number: 9999, status: "DRAFT" } });
    await db.planRevisionChapter.create({ data: { revisionId: draft.id, date: fromDateOnly("2027-01-20"), position: 1, bookId: 1, chapter: 1 } });
    try {
      const view = await getCurrentPublishedPlan();
      // 20/jan publicado é Gn 41-42 · Mt 14; o Gênesis 1 do rascunho não pode aparecer.
      expect(view!.days.find((d) => d.date === "2027-01-20")!.chapters.map((c) => c.reference)).not.toContain("Gênesis 1");
    } finally {
      await db.planRevision.delete({ where: { id: draft.id } });
    }
  });
});

describe("apagar plano", () => {
  it("recusa o plano exibido aos membros e apaga outro com revisões e marcações", async () => {
    const current = await db.readingPlan.findFirstOrThrow({ where: { isCurrent: true } });
    await expect(deletePlan(current.id, userA)).rejects.toMatchObject({ code: "plan_current" });
    const plan = await db.readingPlan.create({ data: { slug: `${TAG}-plano`, title: TAG, startDate: fromDateOnly(DATE) } });
    await db.planRevision.create({ data: { planId: plan.id, number: 1, status: "DRAFT" } });
    await db.readingProgress.create({ data: { userId: userA, planId: plan.id, date: fromDateOnly(DATE), bookId: 1, chapter: 1 } });
    await deletePlan(plan.id, userA);
    expect(await db.readingPlan.count({ where: { id: plan.id } })).toBe(0);
    expect(await db.readingProgress.count({ where: { planId: plan.id } })).toBe(0);
    await db.auditLog.deleteMany({ where: { entityId: plan.id } });
  });
});

describe("progresso por capítulo", () => {
  it("marcar duas vezes mantém um único registro e o dia só conclui com todos os capítulos", async () => {
    await markChapter(userA, DATE, 1, 5);
    await markChapter(userA, DATE, 1, 5);
    expect(await db.readingProgress.count({ where: { userId: userA } })).toBe(1);

    let day = await markChapter(userA, DATE, 1, 6);
    expect(day).toMatchObject({ done: 2, total: 3, complete: false });
    day = await markChapter(userA, DATE, 40, 2);
    expect(day).toMatchObject({ done: 3, complete: true });
    expect((await getMemberProgress(userA, DATE))!.stats).toMatchObject({ chaptersRead: 3, daysComplete: 1 });
  });

  it("desfazer reabre um dia concluído e é repetível", async () => {
    const day = await unmarkChapter(userA, DATE, 1, 6);
    expect(day).toMatchObject({ done: 2, complete: false });
    await unmarkChapter(userA, DATE, 1, 6);
    expect((await getMemberProgress(userA, DATE))!.stats.daysComplete).toBe(0);
  });

  it("não marca capítulo fora do plano publicado nem dia não publicado", async () => {
    await expect(markChapter(userA, DATE, 2, 1)).rejects.toMatchObject({ status: 404 });
    await expect(markChapter(userA, "2027-02-01", 1, 1)).rejects.toMatchObject({ status: 404 });
  });

  it("o progresso de um membro não aparece para outro", async () => {
    expect((await getMemberProgress(userB, DATE))!.stats.chaptersRead).toBe(0);
    expect(await db.readingProgress.count({ where: { userId: userB } })).toBe(0);
  });

  it("a consulta administrativa traz o progresso do membro", async () => {
    const rows = await listMemberProgress(TAG, DATE);
    const a = rows.find((r) => r.id === userA)!;
    expect(a.chapters).toBe(2); // Gênesis 5 e Mateus 2 permaneceram marcados
    expect(rows.find((r) => r.id === userB)!.chapters).toBe(0);
  });
});

describe("destaques, salvos e notas", () => {
  beforeAll(async () => {
    await db.bibleEdition.upsert({
      where: { code: "ARA" },
      create: { code: "ARA", name: "ARA", sourceId: "ARA", isActive: true, isDefault: true },
      update: { isActive: true },
    });
  });

  it("destaque é idempotente, troca de cor e é privado por usuário", async () => {
    await setHighlights(userA, { bookId: 1, chapter: 5, verses: [1, 2], color: "amber" });
    await setHighlights(userA, { bookId: 1, chapter: 5, verses: [2], color: "sky" });
    expect(await listHighlights(userA, 1, 5)).toEqual([{ verse: 1, color: "amber" }, { verse: 2, color: "sky" }]);
    expect(await listHighlights(userB, 1, 5)).toEqual([]);
  });

  it("salva versículo com nota, atualiza e não permite mexer no salvo de outro membro", async () => {
    const saved = await saveVerse(userA, { bookId: 1, chapter: 5, verse: 3, editionCode: "ARA", verseText: "texto", note: "minha nota" });
    expect(saved.reference).toBe("Gênesis 5:3 (ARA)");
    await saveVerse(userA, { bookId: 1, chapter: 5, verse: 3, editionCode: "ARA", verseText: "texto", note: "nota 2" });
    expect(await listSavedForChapter(userA, 1, 5)).toHaveLength(1);
    expect((await listSavedForChapter(userA, 1, 5))[0].note).toBe("nota 2");

    expect(await listSavedForChapter(userB, 1, 5)).toEqual([]);
    await expect(updateSavedNote(userB, saved.id, "invasão")).rejects.toMatchObject({ status: 404 });
    await expect(removeSaved(userB, saved.id)).rejects.toMatchObject({ status: 404 });
    await removeSaved(userA, saved.id);
    expect(await listSavedForChapter(userA, 1, 5)).toEqual([]);
  });

  it("recusa referência inválida e edição inativa", async () => {
    await expect(setHighlights(userA, { bookId: 1, chapter: 99, verses: [1], color: "amber" })).rejects.toMatchObject({ status: 400 });
    await expect(saveVerse(userA, { bookId: 1, chapter: 1, verse: 1, editionCode: "XXX", verseText: "t" })).rejects.toMatchObject({ status: 400 });
  });
});

describe("capítulo via provedor (simulado)", () => {
  it("normaliza, ordena, remove duplicados e marca a origem como simulada", async () => {
    setBibleProviderForTests(fake());
    const c = await getChapter("ARA", 1, 5);
    expect(c.verses).toEqual([{ number: 1, text: "primeiro verso" }, { number: 2, text: "segundo verso" }]);
    expect(c.reference).toBe("Gênesis 5");
    expect(c.edition.code).toBe("ARA");
    expect(c.source.simulated).toBe(true);
  });

  it("edição desativada não devolve texto", async () => {
    setBibleProviderForTests(fake());
    await db.bibleEdition.update({ where: { code: "ARA" }, data: { isActive: false } });
    try {
      await expect(getChapter("ARA", 1, 5)).rejects.toThrow(/edição/i);
    } finally {
      await db.bibleEdition.update({ where: { code: "ARA" }, data: { isActive: true } });
    }
  });

  it("falha do provedor chega como erro tratável e integração ausente vira not_configured", async () => {
    setBibleProviderForTests(fake({ getChapter: async () => { throw new BibleProviderError("unavailable", "fora"); } }));
    await expect(getChapter("ARA", 1, 5)).rejects.toMatchObject({ code: "unavailable" });
    setBibleProviderForTests(null);
    await expect(getChapter("ARA", 1, 5)).rejects.toMatchObject({ code: "not_configured" });
  });

  it("guarda texto, aviso e comprovante no cache e junta consultas simultâneas em uma só", async () => {
    const code = `T${Date.now() % 1e9}`;
    const calls: number[] = [];
    setBibleProviderForTests(fake({ id: TAG, simulated: false, getChapter: async () => {
      calls.push(1);
      await new Promise((r) => setTimeout(r, 30));
      return { verses: [{ verse: 1, text: "verso" }], copyright: "© Titular", fumsToken: "tok" };
    } }));
    await db.bibleEdition.create({ data: { code, name: code, sourceId: code, isActive: true, cacheAllowed: true } });
    try {
      const many = await Promise.all([getChapter(code, 1, 1), getChapter(code, 1, 1), getChapter(code, 1, 1)]);
      expect(calls).toHaveLength(1);
      expect(many[2]).toMatchObject({ copyright: "© Titular", fumsToken: "tok", source: { cached: false } });
      expect(await getChapter(code, 1, 1)).toMatchObject({ copyright: "© Titular", fumsToken: "tok", source: { cached: true }, verses: [{ number: 1, text: "verso" }] });
      expect(calls).toHaveLength(1);
      await db.bibleChapterCache.updateMany({ where: { provider: TAG }, data: { fetchedAt: new Date(Date.now() - 31 * 86_400_000) } });
      expect((await getChapter(code, 1, 1)).source.cached).toBe(false); // a licença exige renovar em até 30 dias
      expect(calls).toHaveLength(2);
    } finally {
      await db.bibleChapterCache.deleteMany({ where: { provider: TAG } });
      await db.bibleEdition.delete({ where: { code } });
    }
  });

  it("capítulo inexistente é recusado antes de chamar o provedor", async () => {
    setBibleProviderForTests(fake({ getChapter: async () => { throw new Error("não deveria chamar"); } }));
    await expect(getChapter("ARA", 1, 51)).rejects.toThrow(/inválido/i);
  });
});
