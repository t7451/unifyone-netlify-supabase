import { afterEach, describe, expect, it, vi } from "vitest";
import {
  handleTomtomTile,
  isTomtomTilePath,
} from "../../netlify/functions/_lib/tomtomTile";

const ORIGINAL_KEY = process.env.TOMTOM_API_KEY;

afterEach(() => {
  vi.restoreAllMocks();
  if (ORIGINAL_KEY === undefined) delete process.env.TOMTOM_API_KEY;
  else process.env.TOMTOM_API_KEY = ORIGINAL_KEY;
});

describe("TomTom tile proxy", () => {
  it("recognises tile paths that the /api/* server must hand off", () => {
    expect(isTomtomTilePath("/api/tomtom-traffic-tile/flow/10/163/364")).toBe(
      true
    );
    expect(isTomtomTilePath("/api/trpc/auth.me")).toBe(false);
  });

  it("returns 503 rather than a tRPC 404 when the key is missing", async () => {
    delete process.env.TOMTOM_API_KEY;
    const res = await handleTomtomTile(
      new Request("https://1commerce.online/api/tomtom-traffic-tile/flow/10/163/364")
    );
    expect(res.status).toBe(503);
  });

  it("rejects bad coordinates without calling TomTom", async () => {
    process.env.TOMTOM_API_KEY = "test-key";
    const fetchSpy = vi.spyOn(globalThis, "fetch");
    const res = await handleTomtomTile(
      new Request("https://1commerce.online/api/tomtom-traffic-tile/flow/ten/1/2")
    );
    expect(res.status).toBe(400);
    expect(fetchSpy).not.toHaveBeenCalled();
  });

  it("proxies a flow tile as PNG with the key kept server-side", async () => {
    process.env.TOMTOM_API_KEY = "test-key";
    const fetchSpy = vi
      .spyOn(globalThis, "fetch")
      .mockResolvedValue(new Response(new Uint8Array([137, 80, 78, 71])));
    const res = await handleTomtomTile(
      new Request("https://1commerce.online/api/tomtom-traffic-tile/flow/10/163/364.png")
    );
    expect(res.status).toBe(200);
    expect(res.headers.get("Content-Type")).toBe("image/png");
    const upstream = String(fetchSpy.mock.calls[0][0]);
    expect(upstream).toContain("/traffic/map/4/tile/flow/relative0/10/163/364.png");
  });
});
