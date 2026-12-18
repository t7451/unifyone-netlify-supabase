import { drizzle } from "drizzle-orm/pg-proxy";
import { describe, expect, it, vi } from "vitest";
import { getDb } from "./db";
import { recordPayPalWebhookEvent } from "./payments/paypal/repo";
import { recordSquareWebhookEvent } from "./payments/square/repo";

vi.mock("./db", () => ({ getDb: vi.fn() }));
vi.mock("./_core/sdk", () => ({ sdk: {} }));

describe("payment webhook receipt persistence", () => {
  it.each([
    {
      table: "paypal_webhook_events",
      record: () =>
        recordPayPalWebhookEvent(
          { id: "paypal-test", event_type: "TEST.EVENT" },
          "received"
        ),
    },
    {
      table: "square_webhook_events",
      record: () =>
        recordSquareWebhookEvent(
          { event_id: "square-test", type: "test.event" },
          "received"
        ),
    },
  ])(
    "preserves the processed receipt in $table on replay",
    async ({ table, record }) => {
      const execute = vi.fn(async (_query: string, _params: unknown[]) => ({
        rows: [],
      }));
      vi.mocked(getDb).mockResolvedValue(
        drizzle(execute) as unknown as NonNullable<
          Awaited<ReturnType<typeof getDb>>
        >
      );

      await record();

      expect(execute).toHaveBeenCalledOnce();
      const [[query, params]] = execute.mock.calls;
      expect(query).toContain(`insert into "${table}"`);
      expect(query).toMatch(
        new RegExp(`where "${table}"\\."status" <> \\$\\d+$`)
      );
      expect(params.at(-1)).toBe("processed");
    }
  );
});
