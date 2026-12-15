import { beforeEach, describe, expect, it, vi } from "vitest";

const consent = vi.hoisted(() => ({
  granted: false,
  listener: undefined as ((r: { analytics: boolean }) => void) | undefined,
}));
vi.mock("./consent", () => ({
  hasAnalyticsConsent: () => consent.granted,
  onConsentChange: (fn: (r: { analytics: boolean }) => void) => {
    consent.listener = fn;
    return () => {};
  },
}));

const PIXEL_ID = "123456789012345";

function page() {
  const scripts: { src?: string }[] = [];
  const calls: unknown[][] = [];
  const win = {} as unknown as Window & Record<string, unknown>;
  const doc = {
    createElement: () => ({}),
    getElementsByTagName: () => [],
    head: { appendChild: (s: { src?: string }) => scripts.push(s) },
  } as unknown as Document;
  return { win, doc, scripts, calls };
}

describe("Meta Pixel loading", () => {
  beforeEach(() => {
    vi.resetModules();
    consent.granted = false;
    consent.listener = undefined;
  });

  it("requests nothing from Meta before the visitor agrees", async () => {
    const { initMetaPixel } = await import("./metaPixelInit");
    const { win, doc, scripts } = page();
    initMetaPixel(win, doc, PIXEL_ID);
    expect(scripts).toHaveLength(0);
    expect(win.fbq).toBeUndefined();
  });

  it("loads once after the visitor agrees", async () => {
    const { initMetaPixel } = await import("./metaPixelInit");
    const { win, doc, scripts } = page();
    consent.granted = true;
    initMetaPixel(win, doc, PIXEL_ID);
    initMetaPixel(win, doc, PIXEL_ID);
    expect(scripts.map(s => s.src)).toEqual([
      "https://connect.facebook.net/en_US/fbevents.js",
    ]);
    expect(typeof win.fbq).toBe("function");
  });

  it("does nothing without a real pixel id", async () => {
    const { initMetaPixel } = await import("./metaPixelInit");
    consent.granted = true;
    for (const id of [undefined, "", "abc", "%VITE_META_PIXEL_ID%"]) {
      const { win, doc, scripts } = page();
      initMetaPixel(win, doc, id);
      expect(scripts).toHaveLength(0);
    }
  });
});
