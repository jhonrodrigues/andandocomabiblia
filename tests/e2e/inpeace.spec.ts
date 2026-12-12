import { expect, test } from "@playwright/test";

test("@mobile entrada InPeace fica acessível a partir do login local", async ({ page }) => {
  await page.goto("/entrar?next=%2Fbiblia");
  await expect(page).toHaveURL(/\/entrar\?next=%2Fbiblia/);
  await expect(page.getByRole("heading", { name: "Entrar com InPeace" })).toBeVisible();
  await expect(page.getByLabel("E-mail")).toBeVisible();
  await expect(page.getByLabel("Senha")).toBeVisible();
  await expect(page.getByRole("button", { name: "Entrar com InPeace" })).toBeVisible();
});
