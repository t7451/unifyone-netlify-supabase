import { z } from "zod";
import { isValidShopDomain } from "./shopifyHmac";

const providerTokenSchema = z.object({
  access_token: z.string().min(1),
  refresh_token: z.string().min(1),
  expires_in: z.number().positive(),
  refresh_token_expires_in: z.number().positive(),
  scope: z.string(),
});

const storedTokenSchema = z.object({
  accessToken: z.string().min(1),
  refreshToken: z.string().min(1),
  expiresAt: z.number(),
  refreshExpiresAt: z.number(),
});

type StoredToken = z.infer<typeof storedTokenSchema>;
const PREFIX = "offline-v1:";

export function serializeShopifyOfflineToken(token: StoredToken) {
  return PREFIX + JSON.stringify(token);
}

export function parseShopifyOfflineToken(value: string): StoredToken | null {
  return value.startsWith(PREFIX)
    ? storedTokenSchema.parse(JSON.parse(value.slice(PREFIX.length)))
    : null;
}

export async function requestShopifyOfflineToken(
  shop: string,
  grant: { code: string } | { refreshToken: string }
) {
  const clientId = process.env.SHOPIFY_API_KEY;
  const clientSecret = process.env.SHOPIFY_API_SECRET;
  if (!isValidShopDomain(shop) || !clientId || !clientSecret) {
    throw new Error("Shopify OAuth is unavailable.");
  }
  const response = await fetch(`https://${shop}/admin/oauth/access_token`, {
    method: "POST",
    redirect: "error",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      client_id: clientId,
      client_secret: clientSecret,
      ...("code" in grant
        ? { code: grant.code, expiring: "1" }
        : { grant_type: "refresh_token", refresh_token: grant.refreshToken }),
    }),
    signal: AbortSignal.timeout(10_000),
  });
  if (!response.ok) {
    if (response.status === 401 && "refreshToken" in grant) {
      throw new Error("Shopify authorization expired. Reconnect the store.");
    }
    throw new Error(`Shopify token request returned HTTP ${response.status}.`);
  }
  const token = providerTokenSchema.parse(await response.json());
  const now = Date.now();
  return {
    accessToken: token.access_token,
    refreshToken: token.refresh_token,
    expiresAt: now + token.expires_in * 1000,
    refreshExpiresAt: now + token.refresh_token_expires_in * 1000,
    scope: token.scope,
  };
}
