import { describe, expect, it } from "vitest";
import {
  StaticHeadRegistry,
  headTagKey,
  type HeadElementLike,
} from "./staticHeadDedupe";

function el(
  tagName: string,
  attrs: Record<string, string> = {}
): HeadElementLike & { removed: boolean } {
  const node = {
    tagName: tagName.toUpperCase(),
    removed: false,
    getAttribute: (name: string) => attrs[name] ?? null,
    remove() {
      node.removed = true;
    },
    get isConnected() {
      return !node.removed;
    },
  };
  return node;
}

describe("headTagKey", () => {
  it("keys the tags that must be unique", () => {
    expect(headTagKey(el("title"))).toBe("title");
    expect(headTagKey(el("meta", { name: "Description" }))).toBe(
      "meta:name:description"
    );
    expect(headTagKey(el("meta", { property: "og:title" }))).toBe(
      "meta:property:og:title"
    );
    expect(headTagKey(el("link", { rel: "canonical" }))).toBe("link:canonical");
  });

  it("ignores tags where duplicates are fine", () => {
    expect(headTagKey(el("meta", { charset: "utf-8" }))).toBeNull();
    expect(headTagKey(el("link", { rel: "stylesheet" }))).toBeNull();
    expect(
      headTagKey(el("script", { type: "application/ld+json" }))
    ).toBeNull();
  });
});

describe("StaticHeadRegistry", () => {
  it("removes the static title and description once React adds its own", () => {
    const staticTitle = el("title");
    const staticDesc = el("meta", { name: "description" });
    const staticCanonical = el("link", { rel: "canonical" });
    const registry = new StaticHeadRegistry([
      staticTitle,
      staticDesc,
      staticCanonical,
    ]);

    expect(registry.handleAdded(el("title"))).toBe(1);
    expect(registry.handleAdded(el("meta", { name: "description" }))).toBe(1);
    expect(staticTitle.removed).toBe(true);
    expect(staticDesc.removed).toBe(true);
    expect(staticCanonical.removed).toBe(false);
  });

  it("leaves static tags alone when nothing replaces them", () => {
    const staticOg = el("meta", { property: "og:image" });
    const registry = new StaticHeadRegistry([staticOg]);
    registry.handleAdded(el("meta", { property: "og:title" }));
    registry.handleAdded(el("script", { type: "application/ld+json" }));
    expect(staticOg.removed).toBe(false);
  });

  it("never removes React's own tags on later route changes", () => {
    const staticTitle = el("title");
    const registry = new StaticHeadRegistry([staticTitle]);
    const firstReactTitle = el("title");
    registry.handleAdded(firstReactTitle);
    // Navigating renders a new title; the earlier React title is React's to
    // manage, and the static one is already gone.
    expect(registry.handleAdded(el("title"))).toBe(0);
    expect(firstReactTitle.removed).toBe(false);
  });

  it("ignores re-added static elements", () => {
    const staticTitle = el("title");
    const registry = new StaticHeadRegistry([staticTitle]);
    expect(registry.handleAdded(staticTitle)).toBe(0);
    expect(staticTitle.removed).toBe(false);
  });

  it("removes every static duplicate for a key", () => {
    const a = el("meta", { name: "description" });
    const b = el("meta", { name: "description" });
    const registry = new StaticHeadRegistry([a, b]);
    expect(registry.handleAdded(el("meta", { name: "description" }))).toBe(2);
    expect(a.removed && b.removed).toBe(true);
  });
});
