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

function page(hostname: string) {
  const scripts: { src?: string }[] = [];
  const win = { location: { hostname } } as unknown as Window &
    Record<string, unknown>;
  const doc = {
    createElement: () => ({}),
    head: { appendChild: (s: { src?: string }) => scripts.push(s) },
  } as unknown as Document;
  return { win, doc, scripts };
}
const choose = (analytics: boolean) => {
  consent.granted = analytics;
  consent.listener?.({ analytics });
};

describe("Google Analytics loading", () => {
  beforeEach(() => {
    vi.resetModules();
    consent.granted = false;
    consent.listener = undefined;
  });

  it("loads nothing until the visitor agrees, then loads once", async () => {
    const { initAnalytics } = await import("./ga");
    const { win, doc, scripts } = page("1commerce.online");
    initAnalytics(win, doc);
    expect(scripts).toHaveLength(0);
    choose(true);
    choose(true);
    expect(scripts.map(s => s.src)).toEqual([
      "https://www.googletagmanager.com/gtag/js?id=G-4KDPPTL31R",
    ]);
    choose(false);
    expect(win["ga-disable-G-4KDPPTL31R"]).toBe(true);
  });

  it("loads straight away for a visitor who already agreed", async () => {
    consent.granted = true;
    const { initAnalytics } = await import("./ga");
    const { win, doc, scripts } = page("www.1commerce.online");
    initAnalytics(win, doc);
    expect(scripts).toHaveLength(1);
  });

  it.each(["localhost", "deploy-preview-1--site.netlify.app"])(
    "stays off on %s",
    async hostname => {
      consent.granted = true;
      const { initAnalytics } = await import("./ga");
      const { win, doc, scripts } = page(hostname);
      initAnalytics(win, doc);
      expect(scripts).toHaveLength(0);
    }
  );
});
