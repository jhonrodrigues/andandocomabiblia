import { describe, expect, it } from "vitest";
import { NextRequest } from "next/server";
import { readJson } from "@/lib/http";

describe("limite do corpo JSON", () => {
  it("aceita JSON dentro do limite", async () => {
    const req = new NextRequest("http://localhost/api/admin/content", { method: "PUT", body: '{"x":1}' });
    expect(await readJson(req, 20)).toEqual({ x: 1 });
  });

  it("rejeita corpo acima do limite mesmo sem depender de Content-Length", async () => {
    const req = new NextRequest("http://localhost/api/admin/content", { method: "PUT", body: JSON.stringify({ x: "a".repeat(100) }) });
    await expect(readJson(req, 20)).rejects.toMatchObject({ status: 413, code: "body_too_large" });
  });
});
