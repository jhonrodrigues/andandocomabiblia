import { expect, test } from "@playwright/test";

test("boas-vindas oferece o app no Android e mantém o navegador @mobile", async ({ page, isMobile }) => {
  await page.goto("/");
  await expect(page).toHaveURL(/\/boas-vindas$/);
  const app = page.getByRole("link", { name: "Abrir no aplicativo" });
  if (isMobile) await expect(app).toHaveAttribute("href", /^intent:/);
  else await expect(app).toHaveCount(0);
  await page.getByRole("link", { name: /^Entrar ou criar cadastro/ }).click();
  await expect(page).toHaveURL(/\/entrar$/);
  await page.getByRole("link", { name: "Ainda não tenho cadastro" }).click();
  await expect(page.getByRole("button", { name: "Criar cadastro" })).toBeVisible();
});
