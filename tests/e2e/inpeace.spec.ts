import { expect, test } from "@playwright/test";

test("@mobile entrada InPeace fica acessível a partir do login local", async ({ page }) => {
  await page.goto("/entrar?next=%2Fbiblia");
  await expect(page).toHaveURL(/\/entrar\?next=%2Fbiblia/);
  await expect(page.getByRole("heading", { name: "Entrar" })).toBeVisible();
  await expect(page.getByLabel("E-mail")).toBeVisible();
  await expect(page.getByLabel("Senha")).toBeVisible();
  await expect(page.getByRole("button", { name: "Entrar" })).toBeVisible();
});

test("@mobile cadastro exige aceite e recuperação tem resposta neutra", async ({ page }) => {
  await page.goto("/entrar");
  await page.getByRole("link", { name: "Ainda não tenho cadastro" }).click();
  await expect(page.getByRole("heading", { name: "Cadastro de membro" })).toBeVisible();
  const terms = page.getByRole("checkbox", { name: /aceito os termos/ });
  await expect(terms).not.toBeChecked();
  await expect(terms).toHaveAttribute("required", "");
  await page.getByRole("link", { name: "Esqueci minha senha" }).click();
  await page.route("**/api/auth/inpeace/esqueci-senha", (route) => route.fulfill({ json: { ok: true } }));
  await page.getByLabel("E-mail").fill("fixture@example.test");
  await page.getByRole("button", { name: "Enviar instruções" }).click();
  await expect(page.getByRole("status")).toContainText("Se houver cadastro");
});
