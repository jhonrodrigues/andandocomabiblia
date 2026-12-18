import { afterAll, beforeAll, expect, it } from "vitest";
import { db } from "@/lib/db";
import { fromDateOnly } from "@/lib/dates";
import { getPosition, savePosition } from "@/modules/reading/personal";

let userId = "";
beforeAll(async () => { userId = (await db.user.create({ data: { email: `posicao-${Date.now()}@test.local`, name: "Leitor", passwordHash: "x" } })).id; });
afterAll(async () => { await db.user.deleteMany({ where: { id: userId } }); });

it("ler o plano não altera onde a leitura da Bíblia parou", async () => {
  await savePosition(userId, { bookId: 43, chapter: 3 });
  await savePosition(userId, { bookId: 1, chapter: 5, planDate: "2027-01-03" }); // enviado por apps já instalados
  expect(await getPosition(userId)).toMatchObject({ bookId: 43, chapter: 3, planDate: null });
});

it("ignora posições antigas que vieram do plano", async () => {
  await db.readingPosition.update({ where: { userId }, data: { planDate: fromDateOnly("2027-01-03") } });
  expect(await getPosition(userId)).toBeNull();
  await savePosition(userId, { bookId: 19, chapter: 23 });
  expect(await getPosition(userId)).toMatchObject({ bookId: 19, chapter: 23 });
});
