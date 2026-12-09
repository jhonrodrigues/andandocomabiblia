import { describe, expect, it } from "vitest";
import { resolveHosts } from "@/lib/hosts";

describe("resolução segura dos hosts", () => {
  it("normaliza hosts configurados distintos", () => {
    expect(resolveHosts("https://app.exemplo.org", "https://admin.exemplo.org")).toEqual({
      appHost: "app.exemplo.org",
      adminHost: "admin.exemplo.org",
      adminEnabled: true,
    });
  });

  it("permite hosts localhost distintos com porta em desenvolvimento", () => {
    expect(resolveHosts("http://localhost:3010", "http://admin.localhost:3010").adminEnabled).toBe(true);
  });

  it("desabilita o portal se admin ausente, inválido, igual ao app, ou em HTTP público", () => {
    expect(resolveHosts("https://app.exemplo.org", undefined)).toMatchObject({ adminHost: null, adminEnabled: false });
    expect(resolveHosts("not a url", "https://admin.exemplo.org")).toMatchObject({ appHost: null, adminHost: null, adminEnabled: false });
    expect(resolveHosts("https://app.exemplo.org", "https://app.exemplo.org").adminEnabled).toBe(false);
    expect(resolveHosts("https://app.exemplo.org", "http://admin.exemplo.org").adminEnabled).toBe(false);
  });

  it("não confunde domínio controlado com domínio malicioso parecido", () => {
    expect(resolveHosts("https://app.exemplo.org", "https://admin.exemplo.org.evil.test").adminEnabled).toBe(true);
    expect(resolveHosts("https://app.exemplo.org", "https://evil-admin.exemplo.org").adminHost).toBe("evil-admin.exemplo.org");
    expect(resolveHosts("https://app.exemplo.org", "https://APP.EXEMPLO.ORG").adminEnabled).toBe(false);
  });
});
