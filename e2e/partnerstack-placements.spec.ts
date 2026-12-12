import { expect, test, type Locator } from "@playwright/test";

const PRINTIFY = "https://try.printify.com/ppiua3tcg0r8";
const TOGGL_TRACK = "https://get.toggl.com/hpi4qaqzt91h";
const DISCLOSURE =
  "Affiliate link: UnifyOne may earn a commission if you use this link.";

test.beforeEach(async ({ context, baseURL }) => {
  const origin = new URL(baseURL!).origin;
  // Test the navigation below without generating real clicks or affiliate hits.
  await context.route("**/*", async route => {
    const url = new URL(route.request().url());
    if (url.href === PRINTIFY || url.href === TOGGL_TRACK) {
      return route.fulfill({
        contentType: "text/html",
        body: "<p>Affiliate destination intercepted by the test</p>",
      });
    }
    if (
      url.origin !== origin ||
      url.pathname.startsWith("/api/events") ||
      url.pathname === "/api/trpc"
    ) {
      return route.abort();
    }
    if (url.pathname.startsWith("/api/trpc/")) {
      const paths = url.pathname.slice("/api/trpc/".length).split(",");
      const results = paths.map(() => ({ result: { data: { json: null } } }));
      return route.fulfill({
        json: url.searchParams.get("batch") === "1" ? results : results[0],
      });
    }
    return route.continue();
  });
});

async function expectDisclosedLink(section: Locator, text: RegExp, href: string) {
  await expect(section.getByText(DISCLOSURE, { exact: true })).toBeVisible();
  const link = section.getByRole("link", { name: text });
  await expect(link).toHaveAttribute("href", href);
  await expect(link).toHaveAttribute("rel", /(?:^|\s)sponsored(?:\s|$)/);
  await expect(link).toHaveAccessibleDescription(DISCLOSURE);
  return link;
}

test("Printify appears beside the cost explanation without disrupting the calculator", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/tools/reseller-break-even");
  await expect(
    page.getByRole("heading", { name: "Reseller Break-Even & Pricing Calculator" })
  ).toBeVisible();
  await page.getByRole("button", { name: "Essentials only" }).click();
  await page.getByLabel("Item acquisition cost ($)", { exact: true }).fill("10");
  await page.getByLabel("Shipping and packaging you pay ($)", { exact: true }).fill("5");
  await page.getByLabel("Combined percentage fee (%)", { exact: true }).fill("10");
  await page.getByRole("button", { name: "Calculate" }).click();
  await expect(page.getByText("$16.67", { exact: true })).toBeVisible();

  const card = page.getByRole("region", {
    name: "Estimate print-on-demand fulfillment costs",
  });
  const link = await expectDisclosedLink(card, /Explore Printify/, PRINTIFY);
  await expect(page.locator('a[href="' + TOGGL_TRACK + '"]')).toHaveCount(0);
  expect(
    await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)
  ).toBe(true);

  await link.focus();
  await expect(link).toBeFocused();
  const popupPromise = page.waitForEvent("popup");
  await page.keyboard.press("Enter");
  const popup = await popupPromise;
  await expect(
    popup.getByText("Affiliate destination intercepted by the test")
  ).toBeVisible();
  expect(popup.url()).toBe(PRINTIFY);
});

test("Toggl Track only appears in the freelance platform comparison", async ({ page }) => {
  await page.goto("/upwork-vs-fiverr");
  const section = page.getByRole("region", {
    name: "Track the hours a freelance project really takes",
  });
  await expectDisclosedLink(section, /Explore Toggl Track/, TOGGL_TRACK);
  await expect(page.locator('a[href="' + PRINTIFY + '"]')).toHaveCount(0);
  const headings = await page.locator(".reading-content h2").allTextContents();
  const compareIndex = headings.indexOf("How to compare your own net pay");
  expect(compareIndex).toBeGreaterThanOrEqual(0);
  expect(headings[compareIndex + 1]).toBe(
    "Track the hours a freelance project really takes"
  );

  for (const path of ["/uber-vs-doordash", "/tools/gig-hourly-rate"]) {
    await page.goto(path);
    await expect(page.locator(".reading-content h1")).toBeVisible();
    await expect(page.locator('a[href="' + TOGGL_TRACK + '"]')).toHaveCount(0);
    await expect(page.locator('a[href="' + PRINTIFY + '"]')).toHaveCount(0);
  }
});
