import { afterEach, expect, it, vi } from "vitest";
import { sendMemberRequest } from "@/integrations/member-onboarding";

afterEach(() => vi.unstubAllGlobals());

it.each([
  [409, { resultado: "ja_existe" }, "account_exists"],
  [409, {}, "registration_pending"],
  [422, { campos: ["cpf", "<invalid>"] }, "invalid_fields"],
])("maps upstream status %i without exposing raw data", async (status, body, code) => {
  vi.stubGlobal("fetch", vi.fn().mockResolvedValue(Response.json(body, { status })));
  const response = await sendMemberRequest("cadastro", {}, "192.0.2.1", "fixture");
  const result = await response.json();
  expect(result.error.code).toBe(code);
  expect(JSON.stringify(result)).not.toContain("<invalid>");
});

it("confirms recovery without revealing account existence", async () => {
  vi.stubGlobal("fetch", vi.fn().mockResolvedValue(Response.json({ ok: true, email: "private" })));
  const response = await sendMemberRequest("esqueci-senha", {}, "192.0.2.1", "fixture");
  expect(await response.json()).toEqual({ ok: true });
});
