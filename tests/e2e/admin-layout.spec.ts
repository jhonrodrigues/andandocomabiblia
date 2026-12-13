import { expect, test } from "@playwright/test";
import { db, loginAdminUi } from "./helpers";

test("quadros do portal cabem na tela @mobile", async ({ page }, info) => {
  test.setTimeout(150_000);
  const host = "http://admin.localhost:3010";
  const member = await db.user.findFirstOrThrow({ where: { isActive: true, roles: { has: "MEMBER" } } });
  const meeting = await db.ebdMeeting.create({
    data: { date: new Date("2098-01-05"), title: "Aula de teste responsivo", sessions: { create: { slot: "MORNING", token: crypto.randomUUID(), expiresAt: new Date(Date.now() + 300_000) } } },
    include: { sessions: true },
  });
  try {
  const routes = ["/entrar", "/", "/planos", "/conteudo", "/comunidade", "/comentarios", "/notificacoes", "/versoes", "/ebd", "/ebd/relatorio", "/membros", `/membros/${member.id}`, "/acessos", `/ebd/${meeting.sessions[0].id}`];
  for (const path of routes) {
    await test.step(path, async () => {
      const res = await page.goto(`${host}${path}`);
      expect(res?.ok()).toBeTruthy();
      await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
      expect(new URL(page.url()).pathname).toBe(path);
      if (process.env.ADMIN_QA_SCREENSHOTS) {
        await page.screenshot({ path: `${process.env.ADMIN_QA_SCREENSHOTS}/${info.project.name}-${path.replaceAll("/", "-")}.png` });
      }
      for (const width of info.project.name === "mobile" ? [390, 320] : [1440, 1024, 820, 768]) {
        await page.setViewportSize({ width, height: 900 });
        const overflow = await page.evaluate(() => {
          const limit = document.documentElement.clientWidth;
          if (document.documentElement.scrollWidth <= limit + 1) return [];
          return Array.from(document.querySelectorAll("main *")).filter((el) => {
            const rect = el.getBoundingClientRect();
            return rect.width > 0 && rect.right > limit + 1 && !el.closest(".admin-table-wrap");
          }).slice(0, 6).map((el) => `${el.tagName}.${el.className}`);
        });
        expect.soft(await page.evaluate(() => document.documentElement.scrollWidth), `${path} @ ${width}: ${overflow.join(", ")}`).toBeLessThanOrEqual(width + 1);
      }
      await page.setViewportSize(info.project.use.viewport!);
    });
    if (path === "/entrar") await loginAdminUi(page, "admin");
  }
  } finally {
    await db.ebdMeeting.delete({ where: { id: meeting.id } });
  }
});
