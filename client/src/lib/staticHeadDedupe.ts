/**
 * Static <head> de-duplication for React 19 + react-helmet-async v3.
 *
 * Why this exists
 * ---------------
 * index.html (and every prerendered route HTML) ships a static <title>,
 * meta description, canonical link and Open Graph / Twitter tags so crawlers
 * that do not run JavaScript still see per-page metadata.
 *
 * On React 19, react-helmet-async v3 stops managing <head> itself: it renders
 * plain <title>/<meta>/<link> elements and React hoists them into <head>.
 * React never removes the static tags that were already there, so once the
 * app mounts every page has two titles, two meta descriptions, two canonicals
 * and so on. Search tools that render JavaScript (Ahrefs Site Audit, Google)
 * report "Multiple title tags" and "Multiple meta description tags" as errors,
 * and `document.title` keeps returning the stale static title.
 *
 * What it does
 * ------------
 * It snapshots the head tags present before React renders. Whenever React
 * later adds a tag with the same identity (same title slot, same meta
 * name/property, canonical link), the matching static tag is detached. When
 * React removes its last tag for that identity (client-side navigation to a
 * page without <PageHead>), the static tag is put back, so every page keeps
 * exactly one title, description and canonical.
 */

/** The minimal element surface this module needs (kept small for tests). */
export interface HeadElementLike {
  tagName: string;
  getAttribute(name: string): string | null;
  remove(): void;
  readonly isConnected: boolean;
}

/**
 * Identity of a head tag that must appear at most once per page, or null when
 * duplicates are harmless (JSON-LD scripts, stylesheets, preconnects…).
 */
export function headTagKey(el: HeadElementLike): string | null {
  const tag = el.tagName.toLowerCase();
  if (tag === "title") return "title";
  if (tag === "meta") {
    const name = el.getAttribute("name");
    if (name) return `meta:name:${name.toLowerCase()}`;
    const property = el.getAttribute("property");
    if (property) return `meta:property:${property.toLowerCase()}`;
    return null;
  }
  if (tag === "link") {
    const rel = (el.getAttribute("rel") ?? "").toLowerCase().trim();
    if (rel === "canonical") return "link:canonical";
    return null;
  }
  return null;
}

/**
 * Tracks the static head tags, detaches each one while a dynamic tag with the
 * same key is mounted, and hands it back once the last such dynamic tag is
 * gone (for example after navigating to a page without <PageHead>). Pure
 * bookkeeping — no DOM APIs — so it is unit-testable.
 */
export class StaticHeadRegistry {
  private readonly staticByKey = new Map<string, HeadElementLike[]>();
  private readonly staticSet = new Set<HeadElementLike>();
  private readonly dynamicByKey = new Map<string, Set<HeadElementLike>>();

  constructor(staticElements: readonly HeadElementLike[]) {
    for (const el of staticElements) {
      const key = headTagKey(el);
      if (!key) continue;
      this.staticSet.add(el);
      const list = this.staticByKey.get(key);
      if (list) list.push(el);
      else this.staticByKey.set(key, [el]);
    }
  }

  /** True when `el` was in <head> before the app rendered. */
  isStatic(el: HeadElementLike): boolean {
    return this.staticSet.has(el);
  }

  /**
   * Called for every element added to <head> after start-up. Detaches the
   * static tags it replaces and returns how many were detached.
   */
  handleAdded(el: HeadElementLike): number {
    if (this.isStatic(el)) return 0;
    const key = headTagKey(el);
    if (!key) return 0;
    const statics = this.staticByKey.get(key);
    if (!statics) return 0;
    const dynamic = this.dynamicByKey.get(key);
    if (dynamic) dynamic.add(el);
    else this.dynamicByKey.set(key, new Set([el]));
    let detached = 0;
    for (const stale of statics) {
      if (stale.isConnected) {
        stale.remove();
        detached++;
      }
    }
    return detached;
  }

  /**
   * Called for every element removed from <head>. Returns the static tags to
   * put back when no dynamic tag with the same key is left.
   */
  handleRemoved(el: HeadElementLike): HeadElementLike[] {
    if (this.isStatic(el)) return [];
    const key = headTagKey(el);
    if (!key) return [];
    const dynamic = this.dynamicByKey.get(key);
    if (!dynamic || !dynamic.delete(el)) return [];
    dynamic.forEach(other => {
      if (!other.isConnected) dynamic.delete(other);
    });
    if (dynamic.size > 0) return [];
    this.dynamicByKey.delete(key);
    return (this.staticByKey.get(key) ?? []).filter(s => !s.isConnected);
  }
}

/**
 * Snapshot the current <head> and keep it free of static/dynamic duplicates.
 * Call once, before the React root renders. Returns a stop function.
 */
export function installStaticHeadDedupe(doc: Document = document): () => void {
  const head = doc.head;
  if (!head || typeof MutationObserver === "undefined") return () => {};

  const registry = new StaticHeadRegistry(
    Array.from(head.children) as unknown as HeadElementLike[]
  );

  const observer = new MutationObserver(records => {
    // Additions first: when React swaps one page's tags for the next in a
    // single commit, the new tag is registered before the old one's removal
    // is seen, so the static fallback is not briefly restored.
    for (const record of records) {
      record.addedNodes.forEach(node => {
        if (node.nodeType === 1) {
          registry.handleAdded(node as unknown as HeadElementLike);
        }
      });
    }
    for (const record of records) {
      record.removedNodes.forEach(node => {
        if (node.nodeType !== 1) return;
        for (const fallback of registry.handleRemoved(
          node as unknown as HeadElementLike
        )) {
          head.appendChild(fallback as unknown as Node);
        }
      });
    }
  });
  observer.observe(head, { childList: true });
  return () => observer.disconnect();
}
