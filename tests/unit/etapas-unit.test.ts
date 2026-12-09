import { describe, expect, it } from "vitest";
import { whatsappInvite, youtubeId } from "@/modules/content/youtube";
import { parseCalendar } from "@/modules/plans/import";
import { computeBestStreak } from "@/modules/reading/progress-calc";
import { sessionState } from "@/modules/ebd/service";

const plan = { startDate: "2027-01-01", durationDays: 365 };

describe("youtube e whatsapp", () => {
  it("extrai o id de formatos válidos e recusa o resto", () => {
    expect(youtubeId("https://www.youtube.com/watch?v=M7lc1UVf-VE")).toBe("M7lc1UVf-VE");
    expect(youtubeId("https://youtu.be/M7lc1UVf-VE")).toBe("M7lc1UVf-VE");
    expect(youtubeId("https://www.youtube.com/shorts/M7lc1UVf-VE")).toBe("M7lc1UVf-VE");
    expect(youtubeId("http://www.youtube.com/watch?v=M7lc1UVf-VE")).toBe("");
    expect(youtubeId("https://evil.example/watch?v=M7lc1UVf-VE")).toBe("");
    expect(youtubeId("https://www.youtube.com/watch?v=curto")).toBe("");
    expect(youtubeId("javascript:alert(1)")).toBe("");
  });
  it("aceita só convite do WhatsApp", () => {
    expect(whatsappInvite("https://chat.whatsapp.com/AbC123xyz")).toBe("https://chat.whatsapp.com/AbC123xyz");
    expect(whatsappInvite("https://chat.whatsapp.com.evil.com/abc")).toBe("");
    expect(whatsappInvite("http://chat.whatsapp.com/abc")).toBe("");
    expect(whatsappInvite("https://wa.me/123")).toBe("");
  });
});

describe("importação do calendário", () => {
  it("lê texto, expande intervalos e relata linhas inválidas", () => {
    const r = parseCalendar(
      ["data;capitulos", "2027-01-01;Gênesis 1–2;Mateus 1", "2027-01-02;Gênesis 3;Livro Falso 1", "2027-01-01;Salmos 1", "31/12/2026;Gênesis 1", "2027-01-05"].join("\n"),
      plan,
    );
    expect(r.days).toHaveLength(1);
    expect(r.days[0].refs).toHaveLength(3);
    expect(r.issues.map((i) => i.line).sort()).toEqual([3, 4, 5, 6]);
    expect(r.duplicates).toEqual(["2027-01-01"]);
    expect(r.missingDates.length).toBe(364);
  });
  it("lê o JSON de referência e aponta datas fora do período", () => {
    const r = parseCalendar(
      JSON.stringify({ days: [{ date: "2027-01-01", chapters: [{ book: "Gen", chapter: 1 }] }, { date: "2028-03-01", chapters: [{ book: "Ps", chapter: 1 }] }, { date: "2027-01-02", chapters: [{ book: "Gen", chapter: 99 }] }] }),
      plan,
    );
    expect(r.days.map((d) => d.date)).toEqual(["2027-01-01", "2028-03-01"]);
    expect(r.outOfRange).toEqual(["2028-03-01"]);
    expect(r.issues).toHaveLength(1);
  });
  it("valida 365 dias completos sem pendências", () => {
    const lines: string[] = [];
    for (let i = 0; i < 365; i++) {
      const d = new Date(Date.UTC(2027, 0, 1 + i)).toISOString().slice(0, 10);
      lines.push(`${d};Salmos ${(i % 150) + 1}`);
    }
    const r = parseCalendar(lines.join("\n"), plan);
    expect(r.days).toHaveLength(365);
    expect(r.issues).toHaveLength(0);
    expect(r.missingDates).toHaveLength(0);
  });
});

describe("sequências e sessões", () => {
  it("maior sequência histórica", () => {
    expect(computeBestStreak(new Set(["2027-01-01", "2027-01-02", "2027-01-03", "2027-01-05", "2027-01-06"]))).toBe(3);
    expect(computeBestStreak(new Set())).toBe(0);
  });
  it("estado da sessão do QR", () => {
    const now = new Date("2027-01-03T12:00:00Z");
    expect(sessionState({ revokedAt: null, expiresAt: new Date("2027-01-03T12:10:00Z") }, now)).toBe("active");
    expect(sessionState({ revokedAt: null, expiresAt: new Date("2027-01-03T11:59:00Z") }, now)).toBe("expired");
    expect(sessionState({ revokedAt: now, expiresAt: new Date("2027-01-03T12:10:00Z") }, now)).toBe("closed");
  });
});

import { extractCheckinToken } from "@/modules/ebd/token";
describe("token do check-in", () => {
  it("lê link completo, caminho ou código; recusa o resto", () => {
    const t = "K_hlGTE_sLN2fEEVNaS05iy7ruZBj-_U";
    expect(extractCheckinToken(`https://app.exemplo.com/ebd/presenca/${t}`)).toBe(t);
    expect(extractCheckinToken(` /ebd/presenca/${t}?x=1 `)).toBe(t);
    expect(extractCheckinToken(t)).toBe(t);
    expect(extractCheckinToken("https://evil.example/qualquer")).toBeNull();
    expect(extractCheckinToken("curto")).toBeNull();
    expect(extractCheckinToken("")).toBeNull();
  });
});
