import { describe, expect, it } from "vitest";
import { SSE_MAX_FAILURES, shouldReconnect } from "./sseRetry";

describe("live-update stream retries", () => {
  it("gives up at once when the server never accepted the stream", () => {
    expect(shouldReconnect(1, false)).toBe(false);
  });

  it("retries a dropped stream, up to the limit", () => {
    expect(shouldReconnect(1, true)).toBe(true);
    expect(shouldReconnect(SSE_MAX_FAILURES, true)).toBe(false);
  });
});
