import { and, eq } from "drizzle-orm";
import { products, shopifyStores, type InsertProduct } from "../drizzle/schema";
import { getDb } from "./db";
import { getStoreToken } from "./_core/shopifyAdmin";
import { isValidShopDomain } from "./_core/shopifyHmac";
import { logSyncEvent } from "./shopify";

const PRODUCT_QUERY = `query UnifyOneProducts($after: String) {
  products(first: 50, after: $after) {
    nodes {
      legacyResourceId title description status
      featuredImage { url }
      priceRangeV2 { minVariantPrice { amount } }
    }
    pageInfo { hasNextPage endCursor }
  }
}`;

type ShopifyProduct = {
  legacyResourceId: string;
  title: string;
  description: string;
  status: string;
  featuredImage: { url: string } | null;
  priceRangeV2: { minVariantPrice: { amount: string } };
};

export async function importShopifyProducts(storeId: number, tenantId: number) {
  const db = await getDb();
  const store = await getStoreToken(storeId);
  if (
    !db ||
    !store ||
    store.tenantId !== tenantId ||
    !isValidShopDomain(store.shopDomain)
  ) {
    throw new Error("Shopify store is unavailable for this workspace.");
  }

  let imported = 0;
  let after: string | null = null;
  const startedAt = Date.now();
  try {
    do {
      const response = await fetch(
        `https://${store.shopDomain}/admin/api/2026-10/graphql.json`,
        {
          method: "POST",
          redirect: "error",
          headers: {
            "Content-Type": "application/json",
            "X-Shopify-Access-Token": store.accessToken,
          },
          body: JSON.stringify({ query: PRODUCT_QUERY, variables: { after } }),
          signal: AbortSignal.timeout(15_000),
        }
      );
      if (!response.ok)
        throw new Error(
          `Shopify product request returned HTTP ${response.status}.`
        );
      const body = (await response.json()) as {
        errors?: unknown[];
        data?: {
          products?: {
            nodes: ShopifyProduct[];
            pageInfo: { hasNextPage: boolean; endCursor: string | null };
          };
        };
      };
      const page = body.data?.products;
      if (body.errors?.length || !page)
        throw new Error("Shopify declined the product query.");

      for (const product of page.nodes) {
        const id = product.legacyResourceId;
        if (!/^\d+$/.test(id))
          throw new Error("Shopify returned an invalid product ID.");
        const fields = {
          name: product.title.slice(0, 500),
          description: product.description,
          price: product.priceRangeV2.minVariantPrice.amount,
          imageUrl: product.featuredImage?.url ?? null,
          status:
            product.status === "ACTIVE"
              ? "active"
              : product.status === "ARCHIVED"
                ? "archived"
                : "draft",
          updatedAt: new Date(),
        } satisfies Partial<InsertProduct>;
        const match = and(
          eq(products.tenantId, tenantId),
          eq(products.shopifyProductId, id)
        );
        const existing = await db
          .update(products)
          .set(fields)
          .where(match)
          .returning({ id: products.id });
        if (!existing.length) {
          const inserted = await db
            .insert(products)
            .values({
              ...fields,
              tenantId,
              slug: `shopify-${id}`,
              shopifyProductId: id,
              trackInventory: false,
            })
            .onConflictDoUpdate({
              target: [products.tenantId, products.slug],
              set: fields,
              setWhere: eq(products.shopifyProductId, id),
            })
            .returning({ id: products.id });
          if (!inserted.length)
            throw new Error(
              `A local product already uses the Shopify import slug for product ${id}.`
            );
        }
        imported++;
      }
      const next = page.pageInfo.hasNextPage ? page.pageInfo.endCursor : null;
      if (page.pageInfo.hasNextPage && (!next || next === after))
        throw new Error("Shopify returned an invalid product cursor.");
      after = next;
    } while (after);
  } catch (error) {
    await logSyncEvent({
      storeId,
      tenantId,
      shopDomain: store.shopDomain,
      event: "products.sync",
      entity: "product",
      direction: "inbound",
      status: "failed",
      errorMsg:
        error instanceof Error ? error.message : "Shopify product sync failed.",
      latencyMs: Date.now() - startedAt,
      payload: { imported },
    });
    throw error;
  }

  const syncedAt = new Date();
  await db
    .update(shopifyStores)
    .set({ lastSyncAt: syncedAt })
    .where(
      and(eq(shopifyStores.id, storeId), eq(shopifyStores.tenantId, tenantId))
    );
  await logSyncEvent({
    storeId,
    tenantId,
    shopDomain: store.shopDomain,
    event: "products.sync",
    entity: "product",
    direction: "inbound",
    status: "success",
    latencyMs: Date.now() - startedAt,
    payload: { imported },
  });
  return { success: true as const, syncedAt: syncedAt.toISOString(), imported };
}
