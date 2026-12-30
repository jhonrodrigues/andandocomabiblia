import { afterAll, beforeAll, expect, it } from "vitest";
import type { ContentKind } from "@prisma/client";
import { db } from "@/lib/db";
import { fromDateOnly } from "@/lib/dates";
import { listPastDays } from "@/modules/content/service";

// Datas antigas para não colidir com o conteúdo de outros testes.
const dates = ["2019-03-01", "2019-03-02", "2019-03-03", "2019-03-04", "2019-03-05", "2019-03-06"].map(fromDateOnly);
const clear = () => db.dailyContent.deleteMany({ where: { date: { in: dates } } });
const published = (day: number, kind: ContentKind, title: string) => ({ date: dates[day - 1], kind, publishedTitle: title, publishedBody: "Texto", publishedAt: new Date() });

beforeAll(async () => {
  await clear();
  await db.dailyContent.createMany({
    data: [
      published(1, "VERSE", "Salmos 23:1"), published(1, "PRAYER", "Oração"), published(1, "VIDEO", "Vídeo"), published(1, "DEVOTIONAL", "Reflexão"),
      published(2, "VERSE", "João 3:16"), published(2, "PRAYER", "Só oração"),
      { date: dates[2], kind: "DEVOTIONAL", draftTitle: "Rascunho", draftBody: "Texto" },
      published(4, "VERSE", "Romanos 8:28"),
      published(5, "DEVOTIONAL", "Hoje"),
      published(6, "DEVOTIONAL", "Futuro"),
    ],
  });
});
afterAll(clear);

it("lista só os dias anteriores publicados, do mais recente ao mais antigo", async () => {
  expect((await listPastDays("2019-03-05")).filter((d) => d.date >= "2019-03-01")).toEqual([
    { date: "2019-03-04", title: "Romanos 8:28" },
    { date: "2019-03-02", title: "Só oração" },
    { date: "2019-03-01", title: "Reflexão" },
  ]);
});
