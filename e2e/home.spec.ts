import { test, expect, type Page } from "@playwright/test";

async function mockPublic(page: Page) {
  await page.route("**/api/events**", route => route.abort());
  await page.route("**/api/trpc/**", route => {
    const url = new URL(route.request().url());
    const results = url.pathname
      .split("/api/trpc/")[1]
      .split(",")
      .map(() => ({ result: { data: { json: null } } }));
    return route.fulfill({
      contentType: "application/json",
      body: JSON.stringify(
        url.searchParams.get("batch") === "1" ? results : results[0]
      ),
    });
  });
}
test.beforeEach(async ({ page }) => {
  await mockPublic(page);
});

test("homepage names the product and leads to account creation", async ({
  page,
}) => {
  await page.goto("/");
  await expect(page).toHaveTitle(/UnifyOne/i);
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  const start = page.getByRole("link", { name: "Start your work log" });
  await expect(start).toBeVisible();
  await expect(start).toHaveAttribute("href", /\/register/);
});

test("actual product previews load and are identified as sample records", async ({
  page,
}) => {
  await page.goto("/");
  const images = page.locator(".work-front img");
  await expect(images).toHaveCount(2);
  for (const image of await images.all()) {
    await image.scrollIntoViewIfNeeded();
    await expect
      .poll(() => image.evaluate(el => (el as HTMLImageElement).naturalWidth))
      .toBeGreaterThan(0);
  }
  await expect(
    page.getByText("Example workspace · sample records", { exact: true })
  ).toBeVisible();
  await expect(
    page.getByText(/Actual product screen, sample records/)
  ).toBeAttached();
});

test("the home preview calculates a loss on mobile and carries figures into the full tool", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/");
  await page.getByRole("link", { name: "Try the pay calculator" }).click();
  const preview = page.getByRole("region", { name: "Try the pay calculator" });
  await expect(page).toHaveURL(/#work-pay-preview$/);
  await preview.getByRole("button", { name: "Try an example" }).click();
  await expect(preview.getByText("Example · Before taxes")).toBeVisible();
  await expect(preview.getByRole("status")).toContainText("$19.50");
  await preview.getByRole("button", { name: "Clear example" }).click();

  await preview.getByLabel("Payout ($)", { exact: true }).fill("11.37");
  const hours = preview.getByLabel("Hours worked", { exact: true });
  await hours.fill("0");
  await expect(hours).toHaveAttribute("aria-invalid", "true");
  await expect(preview.getByRole("status")).toContainText("Enter your payout");
  await hours.fill("2");
  await preview.getByLabel("Work costs ($)", { exact: true }).fill("23.37");
  await expect(preview.getByRole("status")).toContainText("-$6.00");
  await expect(preview.getByRole("status")).toContainText(
    "-$12.00 after costs"
  );
  await preview
    .getByRole("button", { name: "Compare with another job" })
    .click();
  await expect(page).toHaveURL(/\/tools\/gig-hourly-rate$/);
  const earnings = page.getByLabel("Total earnings ($)", { exact: true });
  await expect(earnings).toHaveValue("11.37");
  await expect(
    page.getByLabel("Total work hours", { exact: true })
  ).toHaveValue("2");
  await expect(page.getByLabel("Other costs ($)", { exact: true })).toHaveValue(
    "23.37"
  );
  await expect(page.getByLabel("Tax reserve (%)", { exact: true })).toHaveValue(
    "0"
  );
  await expect(page.getByTestId("hourly-result")).toHaveText("-$6.00 / hour");
  expect(
    await page.evaluate(() => JSON.stringify(history.state))
  ).not.toContain("11.37");
  await page.reload();
  await expect(earnings).toHaveValue("");
});

test("plan comparison keeps monthly and annual signup choices accurate", async ({
  page,
}) => {
  await page.goto("/");
  await page.getByRole("link", { name: "Compare plans", exact: true }).click();
  await expect(page).toHaveURL(/\/pricing$/);
  const pro = page.locator(".marketing-plan").filter({
    has: page.getByRole("heading", { name: "Gig Pro", exact: true }),
  });
  await expect(pro.locator(".marketing-plan-price")).toContainText("$4.99");
  await page.getByRole("button", { name: /Annual/ }).click();
  await expect(pro.locator(".marketing-plan-price")).toContainText("$49");
  await expect(
    pro.getByRole("link", { name: "Choose Pro", exact: true })
  ).toHaveAttribute("href", /period%3Dyearly|period=yearly/);
});

test("mobile navigation is keyboard recoverable and public pages fit the viewport", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/");
  const toggle = page.getByRole("button", { name: "Open navigation" });
  await toggle.click();
  await expect(
    page.getByRole("button", { name: "Close navigation" })
  ).toHaveAttribute("aria-expanded", "true");
  await page.keyboard.press("Escape");
  await expect(toggle).toBeFocused();
  for (const path of ["/", "/the-system", "/pricing", "/tools", "/about"]) {
    await page.goto(path);
    await expect(page.getByRole("heading", { level: 1 }).first()).toBeVisible();
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth
      )
    ).toBe(true);
  }
});
