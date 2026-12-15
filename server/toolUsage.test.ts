import { beforeEach, describe, expect, it, vi } from "vitest";

const blobs = vi.hoisted(() => ({ keys: [] as string[], broken: false }));
vi.mock("@netlify/blobs", () => ({
  getStore: () => ({
    set: async (key: string) => {
      if (blobs.broken) throw new Error("offline");
      blobs.keys.push(key);
    },
    list: async ({ prefix }: { prefix: string }) => ({
      blobs: blobs.keys.filter(k => k.startsWith(prefix)).map(key => ({ key })),
    }),
  }),
}));

import { completionCounts, recordCompletion } from "./lib/toolUsage";

const TOOL = "quarterly-tax-estimator";

describe("completed-estimate counter", () => {
  beforeEach(() => {
    blobs.keys = [];
    blobs.broken = false;
  });

  it("stores only the tool, the day and a random id", async () => {
    await recordCompletion(TOOL, new Date("2027-01-05T23:00:00Z"));
    expect(blobs.keys[0]).toMatch(
      /^quarterly-tax-estimator\/2027-01-05\/[0-9a-f-]{36}$/
    );
  });

  it("totals by day", async () => {
    await recordCompletion(TOOL, new Date("2027-01-05T01:00:00Z"));
    await recordCompletion(TOOL, new Date("2027-01-05T02:00:00Z"));
    await recordCompletion(TOOL, new Date("2027-01-06T01:00:00Z"));
    expect(await completionCounts(TOOL)).toEqual({
      tool: TOOL,
      total: 3,
      byDay: { "2027-01-05": 2, "2027-01-06": 1 },
    });
  });

  it("does not throw when storage is down", async () => {
    blobs.broken = true;
    vi.spyOn(console, "warn").mockImplementation(() => {});
    expect(await recordCompletion(TOOL)).toBe(false);
  });
});
