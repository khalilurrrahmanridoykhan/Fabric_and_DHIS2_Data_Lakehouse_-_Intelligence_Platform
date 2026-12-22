import { expect, test } from "@playwright/test";

const routes = ["/", "/alerts", "/about", "/districts/O6uvpzGd5pu"];

for (const route of routes) {
  test(`demo notice is visible on ${route}`, async ({ page }) => {
    await page.goto(route);
    await expect(page.getByText("DHIS2 public demo data.")).toBeVisible();
  });
}
