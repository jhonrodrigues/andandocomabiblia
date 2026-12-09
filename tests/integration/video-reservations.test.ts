import { afterAll, describe, expect, it } from "vitest";
import { randomUUID } from "node:crypto";
import { db } from "@/lib/db";
import { reserveVideoUpload } from "@/modules/video/reservation";

const ids = Array.from({ length: 6 }, () => randomUUID());
const actor = randomUUID();
afterAll(async () => {
  await db.videoAsset.deleteMany({ where: { id: { in: ids } } });
  await db.user.deleteMany({ where: { id: actor } });
  await db.$disconnect();
});

describe("limite concorrente de uploads", () => {
  it("reserva no máximo cinco uploads mesmo em chamadas simultâneas", async () => {
    const existing = await db.videoAsset.count({ where: { status: { in: ["UPLOADING", "QUEUED", "PROCESSING"] } } });
    const available = Math.max(0, 5 - existing);
    await db.user.create({ data: { id: actor, email: `${actor}@test.local`, name: "Teste", passwordHash: "test" } });
    const results = await Promise.allSettled(ids.map((id) => reserveVideoUpload(id, "2102-10-17", actor)));
    expect(results.filter((r) => r.status === "fulfilled")).toHaveLength(available);
    expect(results.filter((r) => r.status === "rejected")).toHaveLength(6 - available);
    expect(await db.videoAsset.count({ where: { id: { in: ids }, status: "UPLOADING" } })).toBe(available);
  });
});
