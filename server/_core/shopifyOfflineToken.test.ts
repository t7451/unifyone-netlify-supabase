import { afterEach, describe, expect, it, vi } from "vitest";
import {
  parseShopifyOfflineToken,
  requestShopifyOfflineToken,
  serializeShopifyOfflineToken,
} from "./shopifyOfflineToken";

const responseToken = {
  access_token: "sandbox-access-token",
  refresh_token: "sandbox-refresh-token",
  expires_in: 3600,
  refresh_token_expires_in: 86400,
  scope: "write_products",
};

afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

describe("Shopify offline authorization", () => {
  it.each([
    {
      grant: { code: "oauth-code" },
      fields: { code: "oauth-code", expiring: "1" },
    },
    {
      grant: { refreshToken: "previous-token" },
      fields: { grant_type: "refresh_token", refresh_token: "previous-token" },
    },
  ])(
    "requests an expiring token and retains refresh metadata for $grant",
    async ({ grant, fields }) => {
      vi.stubEnv("SHOPIFY_API_KEY", "test-app");
      vi.stubEnv("SHOPIFY_API_SECRET", "test-secret");
      const request = vi
        .fn<typeof fetch>()
        .mockResolvedValue(Response.json(responseToken));
      vi.stubGlobal("fetch", request);

      const token = await requestShopifyOfflineToken(
        "sandbox.myshopify.com",
        grant
      );

      const [url, init] = request.mock.calls[0];
      expect(url).toBe(
        "https://sandbox.myshopify.com/admin/oauth/access_token"
      );
      expect(Object.fromEntries(init?.body as URLSearchParams)).toMatchObject(
        fields
      );
      expect(init?.redirect).toBe("error");
      expect(
        parseShopifyOfflineToken(serializeShopifyOfflineToken(token))
      ).toEqual({
        accessToken: responseToken.access_token,
        refreshToken: responseToken.refresh_token,
        expiresAt: token.expiresAt,
        refreshExpiresAt: token.refreshExpiresAt,
      });
      expect(token.refreshExpiresAt).toBeGreaterThan(token.expiresAt);
    }
  );

  it("preserves compatibility with a stored legacy token", () => {
    expect(parseShopifyOfflineToken("shpat_legacy_fixture")).toBeNull();
  });
});
