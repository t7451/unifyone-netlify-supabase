import { expect, test, type Page } from "@playwright/test";

const syncProcedures = [
  "syncMonitor.getSyncStats",
  "syncMonitor.getLatencyChart",
  "syncMonitor.getStoreHealth",
  "syncMonitor.getAuditLog",
];

async function workspace(page: Page, baseURL = "http://localhost:3000") {
  const origin = new URL(baseURL).origin;
  await page.context().addCookies([
    {
      name: "uo_consent",
      value: encodeURIComponent(
        JSON.stringify({
          v: 1,
          necessary: true,
          analytics: false,
          ts: Date.now(),
        })
      ),
      url: origin,
    },
  ]);
  await page.addInitScript(() => {
    localStorage.setItem(
      "unifyone:onboarding:v2:ops-fixture",
      JSON.stringify({ status: "dismissed" })
    );
  });
  const calls: string[] = [];
  const failures = new Set<string>();
  const flagWorkspaces = [
    {
      id: 1,
      name: "Current workspace",
      featureFlags: {
        "revenue-command": {
          enabled: false,
          rolloutPercent: 0,
          flagType: "hard",
          source: "template",
        },
        "legacy-custom": true,
      } as Record<string, unknown>,
    },
    {
      id: 2,
      name: "Other workspace",
      featureFlags: {} as Record<string, unknown>,
    },
  ];
  const flagWrites: unknown[] = [];
  const fixtureData: Record<string, unknown> = {
    "auth.me": {
      id: 7,
      tenantId: 1,
      primaryProduct: "commerce",
      name: "Test operator",
      role: "user",
      openId: "ops-fixture",
      emailVerified: true,
    },
    "tenant.list": [
      { id: 2, name: "Other workspace", primaryProduct: "gig" },
      { id: 1, name: "Current workspace", primaryProduct: "commerce" },
    ],
    "analytics.dashboardOverview": {
      revenueThisMonth: 0,
      revenueChangePct: 0,
      ordersThisMonth: 0,
      ordersChangePct: 0,
      paidOrdersThisMonth: 0,
      totalOrdersThisMonth: 0,
      totalOrdersAllTime: 0,
      customersTotal: 0,
      customersNewThisMonth: 0,
      conversionRateThisMonth: 0,
      conversionRateLastMonth: 0,
    },
    "analytics.revenueByDay": [],
    "analytics.topProductsSummary": [],
    "orders.recentOrders": [],
    "notifications.unreadCount": { count: 0 },
    "notifications.list": [],
    "ai.getSuggestions": [],
    "syncMonitor.getSyncStats": {
      total: 0,
      successRate: 100,
      errorRate: 0,
      avgLatencyMs: 0,
      byEntity: {},
      byStatus: {},
    },
    "syncMonitor.getLatencyChart": [],
    "syncMonitor.getStoreHealth": [],
    "syncMonitor.getAuditLog": { logs: [], total: 0, limit: 25, offset: 0 },
    "developer.health": {
      checks: { database: true, stripe: false },
      tenant: null,
    },
    "developer.listApiKeys": [],
    "developer.webhookStats": [],
    "mcp.health": { status: "ok" },
    "masterControl.status": {
      canUseMasterControl: true,
      account: {
        username: "owner-fixture",
        openId: "owner-fixture",
        role: "admin",
      },
    },
    "masterControl.snapshot": {
      tenants: flagWorkspaces,
      plans: [],
      modules: [{ key: "revenue-command", label: "Revenue Command" }],
      observability: {
        platformMetrics: {
          activeTenantCount: 2,
          activeUsers: 4,
          webhookFailures30d: 6,
        },
        auditLogSummary: [
          {
            id: 1,
            action: "fixture.workspace.updated",
            entityType: "workspace",
            createdAt: "2026-12-17T00:00:00Z",
          },
        ],
      },
      aiGovernance: { usageAnalytics: { requestsUsed: 120 } },
      billing: {
        totalMrr: 100,
        revenueForecast: { annualRunRate: 1200 },
        failedPaymentQueue: [
          { tenantId: 1, name: "Fixture past due", planName: "Pro" },
        ],
      },
      securityControls: {
        impersonationMode: "intent-only",
        auditRequired: true,
      },
    },
  };
  await page.route("**/*", route => {
    const url = new URL(route.request().url());
    if (url.pathname.startsWith("/api/trpc/")) {
      const names = url.pathname.split("/api/trpc/")[1].split(",");
      const requestBody =
        route.request().method() === "POST"
          ? route.request().postDataJSON()
          : null;
      const responses = names.map((path, index) => {
        calls.push(path);
        if (
          path === "masterControl.updateFeatureFlags" &&
          !failures.has(path)
        ) {
          const input = requestBody?.[index]?.json ?? requestBody?.json;
          flagWrites.push(input);
          const targets =
            input.scope === "global"
              ? flagWorkspaces
              : flagWorkspaces.filter(
                  workspace => workspace.id === input.tenantId
                );
          for (const target of targets) {
            for (const { key, ...value } of input.flags) {
              target.featureFlags[key] = { ...value, source: input.scope };
            }
          }
          return { result: { data: { json: { success: true } } } };
        }
        return failures.has(path)
          ? {
              error: {
                json: {
                  message: "Fixture unavailable",
                  code: -32603,
                  data: {
                    code: "INTERNAL_SERVER_ERROR",
                    httpStatus: 500,
                    path,
                  },
                },
              },
            }
          : { result: { data: { json: fixtureData[path] ?? null } } };
      });
      return route.fulfill({
        contentType: "application/json",
        body: JSON.stringify(
          url.searchParams.has("batch") ? responses : responses[0]
        ),
      });
    }
    if (url.origin !== origin || url.pathname.startsWith("/api/")) {
      return route.fulfill({ status: 204 });
    }
    return route.continue();
  });
  return { calls, failures, flagWrites };
}

test("dashboard identifies the active workspace and recovers its failed data checks", async ({
  page,
  baseURL,
}) => {
  const { failures } = await workspace(page, baseURL);
  failures.add("analytics.dashboardOverview");
  await page.goto("/dashboard");
  await expect(
    page.getByRole("link", { name: "Open settings for Current workspace" })
  ).toBeVisible();
  await expect(
    page.getByRole("status").filter({ hasText: "Needs attention" })
  ).toBeVisible();
  await expect(page.getByText("1 of 4 data feeds need retry")).toBeVisible();
  failures.clear();
  await page.getByRole("button", { name: "Refresh command data" }).click();
  await expect(
    page.getByRole("status").filter({ hasText: "Data loaded" })
  ).toBeVisible();
});

test("mobile tool finder follows workspace navigation and supports keyboard selection", async ({
  page,
  baseURL,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await workspace(page, baseURL);
  await page.goto("/sync-monitor");
  const finder = page.getByRole("button", { name: "Find a workspace tool" });
  await finder.click();
  const dialog = page.getByRole("dialog", { name: "Find a workspace tool" });
  const search = dialog.getByRole("combobox", {
    name: "Search workspace tools",
  });
  await search.fill("work history");
  await expect(dialog.getByText("No matching tools.")).toBeVisible();
  await search.press("Escape");
  await expect(finder).toBeFocused();
  await finder.click();
  await search.fill("developer");
  await expect(
    dialog.getByRole("option", { name: "Developer tools" })
  ).toBeVisible();
  await search.press("Enter");
  await expect(page).toHaveURL(/\/developer$/);
});

test("sync monitor distinguishes unavailable data from an empty window and refreshes all four sections", async ({
  page,
  baseURL,
}) => {
  await page.setViewportSize({ width: 320, height: 780 });
  const { calls, failures } = await workspace(page, baseURL);
  syncProcedures.forEach(path => failures.add(path));
  await page.goto("/sync-monitor");
  await expect(page.getByText("Store health unavailable.")).toBeVisible();
  await expect(page.getByText("Audit log unavailable.")).toBeVisible();
  await expect(page.getByText("100%", { exact: true })).toHaveCount(0);
  failures.clear();
  calls.length = 0;
  await page.getByRole("button", { name: "Refresh sync monitor" }).click();
  await expect(page.getByText(/No stores connected/)).toBeVisible();
  await expect(page.getByText(/No sync events found/)).toBeVisible();
  await expect(page.getByText("100%", { exact: true })).toHaveCount(0);
  expect(calls).toEqual(expect.arrayContaining(syncProcedures));
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= window.innerWidth
    )
  ).toBe(true);
});

test("owner controls verify access first and display recorded metrics, audit entries and billing queue", async ({
  page,
  baseURL,
}) => {
  const { calls, failures } = await workspace(page, baseURL);
  failures.add("masterControl.status");
  failures.add("masterControl.snapshot");
  await page.goto("/master-control");
  await expect(
    page.getByText("Owner access could not be verified.")
  ).toBeVisible();
  expect(calls).not.toContain("masterControl.snapshot");

  failures.delete("masterControl.status");
  await page.getByRole("button", { name: "Retry owner access" }).click();
  await expect(
    page.getByText("The owner dashboard data could not be loaded.")
  ).toBeVisible();
  await expect(page.getByRole("tab", { name: "Observability" })).toHaveCount(0);
  failures.delete("masterControl.snapshot");
  await page.getByRole("button", { name: "Retry owner dashboard" }).click();
  const usage = page.locator("[data-slot=card]").filter({
    has: page.getByText("Recorded Kai requests", { exact: true }),
  });
  await expect(usage.getByText("120", { exact: true })).toBeVisible();
  await page.getByRole("tab", { name: "Observability" }).click();
  await expect(page.getByText("fixture.workspace.updated")).toBeVisible();
  await page.getByRole("tab", { name: "Monetization" }).click();
  await page.getByText("View past-due workspaces", { exact: true }).click();
  await expect(page.getByText("Fixture past due · Pro")).toBeVisible();
});

test("developer status flags a failed health request and can recheck it", async ({
  page,
  baseURL,
}) => {
  const { failures } = await workspace(page, baseURL);
  failures.add("developer.health");
  await page.goto("/developer");
  await expect(
    page.getByText("Status incomplete", { exact: true })
  ).toBeVisible();
  await expect(
    page.getByText("Platform health checks are unavailable.")
  ).toBeVisible();
  failures.clear();
  await page.getByRole("button", { name: "Recheck services" }).click();
  await expect(
    page.getByText("Status incomplete", { exact: true })
  ).toHaveCount(0);
  await expect(page.getByText("MCP Worker", { exact: true })).toBeVisible();
});

test("feature flags show saved values and read back an edit for the selected workspace", async ({
  page,
  baseURL,
}) => {
  const { calls, failures, flagWrites } = await workspace(page, baseURL);
  await page.goto("/master-control");
  await page.getByRole("tab", { name: "Modules" }).click();
  const matrix = page.getByRole("list", { name: "Saved feature flags" });
  const row = matrix
    .getByRole("listitem")
    .filter({ hasText: "Revenue Command" });
  await expect(row).toContainText("Disabled");
  await expect(row).toContainText(
    "Provisioning template · 0% rollout · Hard mode"
  );
  await expect(matrix.getByText("legacy-custom")).toBeVisible();
  const picker = page.getByLabel("Workspace", { exact: true });
  await picker.selectOption("2");
  await expect(row).toContainText("Unconfigured");
  await expect(matrix.getByText("legacy-custom")).toHaveCount(0);

  await row.getByRole("button", { name: "Configure Revenue Command" }).click();
  const dialog = page.getByRole("dialog", { name: "Revenue Command" });
  await dialog.getByLabel("Rollout percentage").fill("36");
  failures.add("masterControl.updateFeatureFlags");
  await dialog.getByRole("button", { name: "Save to Other workspace" }).click();
  await expect(dialog.getByRole("alert")).toContainText("Fixture unavailable");
  await expect(dialog.getByLabel("Rollout percentage")).toHaveValue("36");
  expect(flagWrites).toHaveLength(0);

  failures.clear();
  const snapshots = calls.filter(
    path => path === "masterControl.snapshot"
  ).length;
  await dialog.getByRole("button", { name: "Save to Other workspace" }).click();
  await expect(row).toContainText(
    "Workspace override · 36% rollout · Soft mode"
  );
  expect(
    calls.filter(path => path === "masterControl.snapshot").length
  ).toBeGreaterThan(snapshots);
  expect(flagWrites).toEqual([
    {
      scope: "tenant",
      tenantId: 2,
      flags: [
        {
          key: "revenue-command",
          enabled: true,
          rolloutPercent: 36,
          flagType: "soft",
        },
      ],
    },
  ]);
  await picker.selectOption("1");
  await expect(row).toContainText(
    "Provisioning template · 0% rollout · Hard mode"
  );
});
