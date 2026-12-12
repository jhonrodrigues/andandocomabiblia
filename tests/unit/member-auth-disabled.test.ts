import { describe, expect, it } from "vitest";
import { NextRequest } from "next/server";
import { POST as login } from "@/app/api/auth/login/route";
import { POST as register } from "@/app/api/auth/register/route";

describe("acesso local de membros", () => {
  it("não permite login local", async () => {
    const response = await login(new NextRequest("http://localhost/api/auth/login", { method: "POST", body: JSON.stringify({ email: "user@example.org", password: "senha" }) }), undefined);
    expect(response.status).toBe(410);
  });

  it("não permite cadastro local", async () => {
    const response = await register(new NextRequest("http://localhost/api/auth/register", { method: "POST", body: JSON.stringify({ email: "user@example.org", password: "senha", name: "Pessoa" }) }), undefined);
    expect(response.status).toBe(410);
  });
});
