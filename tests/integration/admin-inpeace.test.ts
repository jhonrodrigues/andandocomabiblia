import { randomUUID } from "node:crypto";
import { expect, it, vi } from "vitest";
import { db } from "@/lib/db";
import { findSessionUser, hashToken } from "@/modules/accounts/session";

it("accepts only the current linked identity on the exclusive portal, preserving member sessions", async () => {
  vi.stubEnv("ADMIN_INPEACE_ONLY", "true");
  const id = randomUUID();
  try {
    await db.user.create({ data: { id, email: `${id}@test.local`, name: "Equipe", passwordHash: "fixture", roles: ["ADMIN"], adminInpeaceId: id } });
    for (const [kind, surface, identity] of [["local", "ADMIN", null], ["external", "ADMIN", id], ["member", "MEMBER", null]] as const) {
      await db.session.create({ data: { userId: id, tokenHash: hashToken(`${id}-${kind}`), expiresAt: new Date(Date.now() + 60_000), surface, adminInpeaceId: identity } });
    }
    expect(await findSessionUser(`${id}-local`, "ADMIN")).toBeNull();
    expect(await findSessionUser(`${id}-external`, "ADMIN")).toMatchObject({ id });
    expect(await findSessionUser(`${id}-member`, "ADMIN")).toBeNull();
    expect(await findSessionUser(`${id}-member`)).toMatchObject({ id });
    await db.user.update({ where: { id }, data: { adminInpeaceId: `${id}-new` } });
    expect(await findSessionUser(`${id}-external`, "ADMIN")).toBeNull();
  } finally {
    vi.unstubAllEnvs();
    await db.user.deleteMany({ where: { id } });
  }
});
