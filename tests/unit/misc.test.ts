import { describe, expect, it } from "vitest";
import { addDays, diffDays, isDateOnly, longDateWithWeekday, todayInCampaignTz } from "@/lib/dates";
import { normalizeVerseText } from "@/modules/bible/normalize";
import { can } from "@/modules/accounts/permissions";
import { hashPassword, verifyPassword } from "@/modules/accounts/password";
import { formatVerseRanges } from "@/components/reader/format";

describe("datas", () => {
  it("valida e calcula datas em dia inteiro", () => {
    expect(isDateOnly("2027-01-03")).toBe(true);
    expect(isDateOnly("2027-02-30")).toBe(false);
    expect(isDateOnly("03/01/2027")).toBe(false);
    expect(addDays("2027-01-31", 1)).toBe("2027-02-01");
    expect(diffDays("2027-01-01", "2027-01-03")).toBe(2);
    expect(longDateWithWeekday("2027-01-03")).toBe("Domingo, 3 de janeiro de 2027");
  });
  it("usa o fuso de São Paulo para 'hoje'", () => {
    // 02:30 UTC de 4/jan ainda é 23:30 de 3/jan em São Paulo.
    expect(todayInCampaignTz(new Date("2027-01-04T02:30:00Z"))).toBe("2027-01-03");
  });
});

describe("texto bíblico", () => {
  it("remove marcação e normaliza espaços", () => {
    expect(normalizeVerseText("No princípio<S>7225</S> criou  <i>Deus</i>&nbsp;os céus &amp; a terra.<br/>")).toBe(
      "No princípio criou Deus os céus & a terra.",
    );
    expect(normalizeVerseText("<script>alert(1)</script>texto")).toBe("alert(1)texto");
  });
});

describe("permissões", () => {
  it("membro não tem capacidades administrativas", () => {
    expect(can(["MEMBER"], "admin:access")).toBe(false);
    expect(can(["MEMBER"], "plan:manage")).toBe(false);
    expect(can(["MEMBER"], "progress:read")).toBe(false);
  });
  it("administrador, conteúdo e coordenação têm escopos distintos", () => {
    expect(can(["ADMIN"], "plan:manage") && can(["ADMIN"], "progress:read")).toBe(true);
    expect(can(["CONTENT"], "plan:manage")).toBe(true);
    expect(can(["CONTENT"], "progress:read")).toBe(false);
    expect(can(["COORDINATOR"], "progress:read")).toBe(true);
    expect(can(["COORDINATOR"], "plan:manage")).toBe(false);
  });
  it("pastor escreve os próprios dias, mas não gerencia conteúdo", () => {
    expect(can(["PASTOR"], "admin:access") && can(["PASTOR"], "content:write")).toBe(true);
    expect(can(["PASTOR"], "plan:manage") || can(["PASTOR"], "users:manage") || can(["PASTOR"], "progress:read")).toBe(false);
  });
  it("professor prepara aulas, mas não lê relatórios nem avaliações", () => {
    expect(can(["TEACHER"], "ebd:teach") && can(["TEACHER"], "ebd:lessons")).toBe(true);
    expect(can(["TEACHER"], "ebd:read") || can(["TEACHER"], "ebd:ratings") || can(["TEACHER"], "ebd:schedule")).toBe(false);
    expect(can(["COORDINATOR"], "ebd:schedule")).toBe(true);
    expect(can(["COORDINATOR"], "ebd:ratings") || can(["EBD_TEAM"], "ebd:ratings")).toBe(false);
    expect(can(["ADMIN"], "ebd:ratings")).toBe(true);
  });
});

describe("senha", () => {
  it("verifica hash e rejeita senha errada", async () => {
    const h = await hashPassword("segredo-123");
    expect(h.startsWith("scrypt$")).toBe(true);
    expect(await verifyPassword("segredo-123", h)).toBe(true);
    expect(await verifyPassword("outra", h)).toBe(false);
    expect(await verifyPassword("x", "formato-invalido")).toBe(false);
  });
});

describe("leitor", () => {
  it("formata intervalos de versículos", () => {
    expect(formatVerseRanges([3, 1, 2, 5])).toBe("1-3,5");
    expect(formatVerseRanges([7])).toBe("7");
  });
});
