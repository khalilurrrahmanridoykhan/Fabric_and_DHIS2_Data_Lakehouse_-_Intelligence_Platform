import { expect, test } from "@playwright/test";

test("choosing a district changes the trend from national to that district", async ({ page }) => {
  await page.goto("/");

  const trendHeading = page.getByRole("heading", { level: 3 }).filter({ hasText: "National" });
  await expect(trendHeading).toBeVisible();

  const districtSelect = page.getByLabel("District", { exact: true });
  const districtName = await districtSelect.locator("option").nth(1).textContent();
  await districtSelect.selectOption({ index: 1 });

  await expect(page).toHaveURL(/district=/);
  const escapedName = districtName!.trim().replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  await expect(page.getByRole("heading", { level: 3, name: new RegExp(escapedName) })).toBeVisible();
  await expect(page.getByRole("heading", { level: 3 }).filter({ hasText: "National" })).toHaveCount(0);
});
