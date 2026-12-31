import { expect, it } from "vitest";
import { NextRequest } from "next/server";
import { proxy } from "@/proxy";

it("opens a shared devotional on the app host without a session", () => {
  const url = new URL("/devocional/compartilhado/2027-01-01", process.env.APP_URL || "http://localhost:3010");
  expect(proxy(new NextRequest(url, { headers: { host: url.host } })).status).toBe(200);
});
