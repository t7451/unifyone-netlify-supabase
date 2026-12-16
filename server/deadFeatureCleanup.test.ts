import { beforeEach, describe, expect, it, vi } from "vitest";
import { appRouter } from "./routers";
import type { TrpcContext } from "./_core/context";
import * as notificationsRepo from "./routers/notifications/notifications.repo";
import { registerBuiltinSocialProviders } from "./lib/providers";
import { listRegisteredPlatforms } from "./lib/socialProviders";
import {
  COMPOSER_PLATFORMS,
  NATIVE_PUBLISH_PLATFORMS,
} from "../shared/socialPlatforms";

vi.mock("./routers/notifications/notifications.repo", () => ({
  deleteTrigger: vi.fn().mockResolvedValue(true),
}));

function caller(tenantId: number | null) {
  return appRouter.createCaller({
    user: { id: 7, tenantId, role: "user" },
    req: { headers: {}, protocol: "https" },
    res: { clearCookie: vi.fn(), cookie: vi.fn() },
  } as unknown as TrpcContext);
}

describe("automation trigger selector", () => {
  it("offers only events that can fire for a tenant", async () => {
    const events = await caller(1).automation.getTriggerEvents();
    expect(events.map(e => e.value)).toEqual([
      "order.created",
      "order.status.shipped",
      "order.status.delivered",
      "order.status.cancelled",
      "payment.succeeded",
      "payment.failed",
      "subscription.activated",
      "subscription.cancelled",
      "social.post.published",
      "*",
    ]);
  });
});

describe("notifications.deleteTrigger", () => {
  beforeEach(() => vi.mocked(notificationsRepo.deleteTrigger).mockClear());

  it("scopes the delete to the caller's tenant", async () => {
    await caller(42).notifications.deleteTrigger({ id: 5 });
    expect(notificationsRepo.deleteTrigger).toHaveBeenCalledWith(5, 42);
  });

  it("rejects a user with no tenant", async () => {
    await expect(
      caller(null).notifications.deleteTrigger({ id: 5 })
    ).rejects.toMatchObject({ code: "FORBIDDEN" });
    expect(notificationsRepo.deleteTrigger).not.toHaveBeenCalled();
  });
});

describe("developer.retryWebhook", () => {
  it("is no longer exposed, because nothing processes retried events", () => {
    expect(appRouter._def.procedures).not.toHaveProperty([
      "developer.retryWebhook",
    ]);
  });
});

describe("social composer platforms", () => {
  it("marks as native exactly the platforms that have a provider", () => {
    registerBuiltinSocialProviders();
    expect([...NATIVE_PUBLISH_PLATFORMS].sort()).toEqual(
      listRegisteredPlatforms().sort()
    );
  });

  it("lets a post target every native platform", () => {
    for (const platform of NATIVE_PUBLISH_PLATFORMS) {
      expect(COMPOSER_PLATFORMS).toContain(platform);
    }
  });
});

describe("referral.redeemCredits", () => {
  it("is not exposed, because nothing applies the discount", () => {
    expect(appRouter._def.procedures).not.toHaveProperty([
      "referral.redeemCredits",
    ]);
  });
});

describe("share rewards", () => {
  it("are switched off, so opening a share window cannot earn credits", async () => {
    await expect(
      caller(1).referral.awardSocialShare({ platform: "twitter" })
    ).rejects.toMatchObject({ code: "PRECONDITION_FAILED" });
  });
});
