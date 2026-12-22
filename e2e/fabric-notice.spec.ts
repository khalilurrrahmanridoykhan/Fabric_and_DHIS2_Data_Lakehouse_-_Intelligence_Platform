import { expect, test } from "@playwright/test";

const routes = ["/", "/alerts", "/about", "/districts/O6uvpzGd5pu"];

// These tests run against the default DATA_SOURCE=snapshot build (no Fabric
// credentials in the test environment), so neither notice should claim a
// live connection that isn't real.
for (const route of routes) {
  test(`${route} doesn't claim a live Fabric connection in snapshot mode`, async ({ page }) => {
    await page.goto(route);
    await expect(page.getByText("Connected to Microsoft Fabric.")).toHaveCount(0);
    await expect(page.getByText(/Showing saved data from/)).toHaveCount(0);
  });
}
