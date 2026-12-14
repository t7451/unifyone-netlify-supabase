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
 * name/property, canonical link), the matching static tag is removed. Static
 * tags with no React replacement are left alone, so pages without <PageHead>
 * keep their static metadata.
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
 * Tracks the static head tags and drops each one once a dynamic tag with the
 * same key appears. Pure bookkeeping — no DOM APIs — so it is unit-testable.
 */
export class StaticHeadRegistry {
  private readonly staticByKey = new Map<string, HeadElementLike[]>();
  private readonly staticSet = new Set<HeadElementLike>();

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
   * Called for every element added to <head> after start-up. Removes the
   * static tags it replaces and returns how many were removed.
   */
  handleAdded(el: HeadElementLike): number {
    if (this.isStatic(el)) return 0;
    const key = headTagKey(el);
    if (!key) return 0;
    const list = this.staticByKey.get(key);
    if (!list) return 0;
    let removed = 0;
    for (const stale of list) {
      if (stale.isConnected) {
        stale.remove();
        removed++;
      }
    }
    this.staticByKey.delete(key);
    return removed;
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
    for (const record of records) {
      record.addedNodes.forEach(node => {
        if (node.nodeType === 1) {
          registry.handleAdded(node as unknown as HeadElementLike);
        }
      });
    }
  });
  observer.observe(head, { childList: true });
  return () => observer.disconnect();
}
