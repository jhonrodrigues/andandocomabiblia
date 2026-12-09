import { defineConfig, devices } from "@playwright/test";

const port = 3010;

export default defineConfig({
  testDir: "./tests/e2e",
  timeout: 60_000,
  fullyParallel: false,
  workers: 1,
  reporter: [["list"]],
  use: { baseURL: `http://localhost:${port}`, trace: "retain-on-failure", locale: "pt-BR", timezoneId: "America/Sao_Paulo" },
  projects: [
    { name: "desktop", use: { ...devices["Desktop Chrome"], viewport: { width: 1440, height: 900 } } },
    { name: "mobile", use: { ...devices["Pixel 7"], viewport: { width: 390, height: 844 } }, grep: /@mobile|fluxo completo/ },
  ],
  webServer: [
    { command: "npm run bible:fixture", url: "http://127.0.0.1:4010/get-books/ARA/", reuseExistingServer: true, timeout: 60_000 },
    { command: "npm run dev", url: `http://localhost:${port}/boas-vindas`, reuseExistingServer: true, timeout: 120_000 },
  ],
});
