import { expect, it } from "vitest";
import { rankEngagement } from "@/modules/admin/dashboard-series";

it("prioriza dias ativos e dá a mesma posição em caso de empate", () => {
  const rows = [
    { id: "a", name: "Ana", days: 1, actions: 40, medals: 0 },
    { id: "b", name: "Bia", days: 2, actions: 2, medals: 0 },
    { id: "c", name: "Caio", days: 2, actions: 8, medals: 1 },
  ];
  expect(rankEngagement(rows).map(({ id, position }) => [id, position])).toEqual([["b", 1], ["c", 1], ["a", 3]]);
});
