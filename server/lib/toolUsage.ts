/**
 * Anonymous count of completed tool runs, one blob per run.
 * Holds the tool name and day only: no amounts, IP, cookie or user id.
 * Stored in Netlify Blobs so it needs no database or schema change.
 */
import { randomUUID } from "node:crypto";
import { getStore } from "@netlify/blobs";

export const COUNTED_TOOLS = ["quarterly-tax-estimator"] as const;
export type CountedTool = (typeof COUNTED_TOOLS)[number];

function usageStore() {
  const siteID = process.env.NETLIFY_SITE_ID ?? process.env.SITE_ID;
  const token =
    process.env.NETLIFY_BLOBS_TOKEN ?? process.env.NETLIFY_AUTH_TOKEN;
  const opts = { name: "tool-usage", consistency: "strong" as const };
  return siteID && token
    ? getStore({ ...opts, siteID, token })
    : getStore(opts);
}

/** False when storage is unavailable; counting must never break a tool. */
export async function recordCompletion(tool: CountedTool, now = new Date()) {
  try {
    const day = now.toISOString().slice(0, 10);
    await usageStore().set(`${tool}/${day}/${randomUUID()}`, "1");
    return true;
  } catch (error) {
    console.warn("[toolUsage] record failed:", error);
    return false;
  }
}

/** Completions per UTC day plus the total. Throws if storage cannot be read. */
export async function completionCounts(tool: CountedTool) {
  const { blobs } = await usageStore().list({ prefix: `${tool}/` });
  const byDay: Record<string, number> = {};
  for (const { key } of blobs) {
    const day = key.split("/")[1];
    byDay[day] = (byDay[day] ?? 0) + 1;
  }
  return { tool, total: blobs.length, byDay };
}
