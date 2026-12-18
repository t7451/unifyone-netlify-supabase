/**
 * Server-only: fetch a store row + decrypted access token for outbound Admin API calls.
 * NEVER return the result of this to a client.
 * Falls back to legacy plaintext column for pre-encryption stores.
 */
import { and, eq } from "drizzle-orm";
import { getDb } from "../db";
import { shopifyStores } from "../../drizzle/schema";
import { decryptToken, encryptToken } from "./shopifyTokenCrypto";
import {
  parseShopifyOfflineToken,
  requestShopifyOfflineToken,
  serializeShopifyOfflineToken,
} from "./shopifyOfflineToken";

export type ShopifyStoreToken = {
  id: number;
  shopDomain: string;
  accessToken: string;
  scopes: string;
  tenantId: number | null;
  userId: number;
};

export async function getStoreToken(
  storeId: number
): Promise<ShopifyStoreToken | null> {
  const db = await getDb();
  if (!db) return null;
  const rows = await db
    .select()
    .from(shopifyStores)
    .where(eq(shopifyStores.id, storeId))
    .limit(1);
  if (!rows.length || rows[0].status !== "active") return null;
  const row = rows[0];

  let plaintext: string | null = null;
  if (row.accessTokenEnc)
    plaintext = decryptToken(row.accessTokenEnc, row.tokenCipherVersion ?? 1);
  else if (row.accessToken) plaintext = row.accessToken;
  if (!plaintext) return null;
  const offline = parseShopifyOfflineToken(plaintext);
  let accessToken = offline?.accessToken ?? plaintext;
  let scopes = row.scopes;
  if (offline && offline.expiresAt <= Date.now() + 60_000) {
    if (offline.refreshExpiresAt <= Date.now()) {
      throw new Error("Shopify authorization expired. Reconnect the store.");
    }
    const replacement = await requestShopifyOfflineToken(row.shopDomain, {
      refreshToken: offline.refreshToken,
    });
    const encrypted = encryptToken(serializeShopifyOfflineToken(replacement));
    const [updated] = await db
      .update(shopifyStores)
      .set({
        accessToken: null,
        accessTokenEnc: encrypted.ciphertext,
        tokenCipherVersion: encrypted.version,
        scopes: replacement.scope,
      })
      .where(
        and(
          eq(shopifyStores.id, storeId),
          eq(shopifyStores.status, "active"),
          eq(shopifyStores.accessTokenEnc, row.accessTokenEnc!)
        )
      )
      .returning({ id: shopifyStores.id });
    if (!updated) return getStoreToken(storeId);
    accessToken = replacement.accessToken;
    scopes = replacement.scope;
  }

  return {
    id: row.id,
    shopDomain: row.shopDomain,
    accessToken,
    scopes,
    tenantId: row.tenantId,
    userId: row.userId,
  };
}

export async function getStoreTokenByDomain(
  shopDomain: string
): Promise<ShopifyStoreToken | null> {
  const db = await getDb();
  if (!db) return null;
  const rows = await db
    .select()
    .from(shopifyStores)
    .where(eq(shopifyStores.shopDomain, shopDomain))
    .limit(1);
  if (!rows.length) return null;
  return getStoreToken(rows[0].id);
}
