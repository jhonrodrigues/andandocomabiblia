import { afterAll, describe, expect, it } from "vitest";
import { db } from "@/lib/db";
import { provisionInpeaceUser } from "@/modules/accounts/inpeace";

const tag = `inpeace-test-${Date.now()}`;
const identity = { id_inpeace: tag, nome: "Maria", email: `${tag}@test.local`, is_member: true, pessoa_id: null };

afterAll(async () => {
  await db.user.deleteMany({ where: { email: { startsWith: tag } } });
});

describe("contas InPeace", () => {
  it("reutiliza a conta quando pessoa_id aparece após primeiro login", async () => {
    const first = await provisionInpeaceUser(identity);
    const second = await provisionInpeaceUser({ ...identity, pessoa_id: "01a1e991-8ed6-7f2f-bd6c-d143a140c226" });
    expect(second.id).toBe(first.id);
    expect(second.inpeacePessoaId).toBe("01a1e991-8ed6-7f2f-bd6c-d143a140c226");
    expect(second.roles).toEqual(["MEMBER"]);
  });

  it("não vincula automaticamente uma conta local com mesmo e-mail", async () => {
    const email = `${tag}-local@test.local`;
    await db.user.create({ data: { email, name: "Local", passwordHash: "hash" } });
    await expect(provisionInpeaceUser({ ...identity, id_inpeace: `${tag}-other`, email })).rejects.toMatchObject({ status: 409 });
  });

  it("não abre acesso para conta desativada", async () => {
    await db.user.update({ where: { inpeaceId: tag }, data: { isActive: false } });
    await expect(provisionInpeaceUser(identity)).rejects.toMatchObject({ status: 403 });
  });
});
