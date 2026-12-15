#!/usr/bin/env node
/**
 * validate-jsonld.mjs — WS5 CI gate
 *
 * Tool pages inject JSON-LD at runtime via PageHead + react-helmet-async, so
 * we validate the TypeScript source rather than built HTML. Catches structural
 * regressions (missing @type, empty FAQS, absent applicationCategory) before
 * they ship.
 *
 * Checks each required tools/*.tsx for:
 *   • const jsonLd array declared
 *   • "@context": "https://schema.org" present
 *   • "@type": "WebPage" block with name and url
 *   • no app-type block (see below)
 *   • "@type": "FAQPage" block with mainEntity mapped from a FAQS array
 *   • FAQS array is non-empty (>20 chars of content)
 *
 * Site-wide, it also rejects SoftwareApplication / WebApplication /
 * MobileApplication / VideoGame blocks in any client source, index.html or
 * the prerender plugin unless the same file carries `aggregateRating` or
 * `review`. Google's software-app rich results require one of those two;
 * without them every page carrying the block fails rich-results validation
 * (Ahrefs reported it on all 231 crawled pages of 1commerce.online). Tools
 * are described as free WebPages (isAccessibleForFree) and plans as a
 * Service with an OfferCatalog instead. Only add an app type back together
 * with genuine, visible ratings or reviews.
 *
 * Usage:  node scripts/validate-jsonld.mjs
 * Exit 1 on any failure, 0 on success.
 */

import { readFileSync, existsSync, readdirSync } from "node:fs";
import { join, resolve } from "node:path";

const TOOLS_DIR = resolve(process.cwd(), "client/src/pages/tools");

const REQUIRED_TOOLS = [
  "MileageCalculator.tsx",
  "QuarterlyTaxEstimator.tsx",
  "EarningsConsolidator.tsx",
  "ResellerBreakEven.tsx",
  "CashflowTracker.tsx",
  "SETaxCalculator.tsx",
  "GigHourlyRate.tsx",
  "TaxSetAside.tsx",
];

let failures = 0;

function check(src, label, pattern, hint) {
  if (!pattern.test(src)) {
    console.error(`  FAIL: ${label}`);
    if (hint) console.error(`        hint: ${hint}`);
    return false;
  }
  return true;
}

for (const filename of REQUIRED_TOOLS) {
  const filepath = join(TOOLS_DIR, filename);

  if (!existsSync(filepath)) {
    console.error(`FAIL [${filename}]: file not found at ${filepath}`);
    failures++;
    continue;
  }

  let src = readFileSync(filepath, "utf-8");
  // Thin route wrappers share the actual rendering component and FAQ content.
  if (
    /import TaxPlanningCalculator from "@\/components\/TaxPlanningCalculator"/.test(
      src
    ) &&
    /<TaxPlanningCalculator tool="(?:tax-set-aside|se-tax-calculator)"/.test(
      src
    )
  ) {
    src += readFileSync(
      resolve(TOOLS_DIR, "../../components/TaxPlanningCalculator.tsx"),
      "utf-8"
    );
    src += readFileSync(
      resolve(TOOLS_DIR, "../../content/taxTools.ts"),
      "utf-8"
    );
  }
  // The estimator renders its own page but keeps its FAQs with the other tax copy.
  if (/QUARTERLY_FAQS as FAQS,[\s\S]*?from "@\/content\/taxTools"/.test(src)) {
    src += readFileSync(
      resolve(TOOLS_DIR, "../../content/taxTools.ts"),
      "utf-8"
    );
  }
  console.log(`Checking ${filename}…`);

  let ok = true;

  ok =
    check(
      src,
      "const jsonLd defined",
      /const jsonLd\s*=\s*\[/,
      "add `const jsonLd = [...]` before the component"
    ) && ok;
  ok =
    check(
      src,
      '"@context": "https://schema.org"',
      /"@context":\s*"https:\/\/schema\.org"/,
      'each JSON-LD block must set @context to "https://schema.org"'
    ) && ok;
  ok =
    check(
      src,
      '"@type": "WebPage" block',
      /"@type":\s*"WebPage"/,
      "tool pages require a WebPage structured-data block"
    ) && ok;
  ok =
    check(
      src,
      "WebPage url field",
      /url:\s*(?:CANONICAL\b|canonical\b|`\$\{SITE_URL\}\/tools\/)/,
      "the WebPage block must set url to the page's canonical URL"
    ) && ok;
  ok =
    check(
      src,
      '"@type": "FAQPage" block',
      /"@type":\s*"FAQPage"/,
      "tool pages require a FAQPage structured-data block"
    ) && ok;
  // mainEntity can be driven by a shared FAQS array (preferred) or inline.
  // Either pattern is valid; we just ensure there's actual content.
  const hasMainEntityFaqs = /mainEntity:\s*(?:TAX_TOOL_)?FAQS\.map/.test(src);
  const hasMainEntityInline = /mainEntity:\s*\[[\s\S]{30,}/.test(src);
  if (!hasMainEntityFaqs && !hasMainEntityInline) {
    console.error(
      "  FAIL: FAQPage.mainEntity must be non-empty (via FAQS array or inline)"
    );
    ok = false;
  }

  // If using the shared FAQS array pattern, verify it's non-empty
  if (hasMainEntityFaqs) {
    ok =
      check(
        src,
        "FAQS array non-empty",
        /const (?:TAX_TOOL_|QUARTERLY_)?FAQS(?:\s*:\s*Array[^=]*)?\s*=\s*\[[\s\S]{30,}/,
        "FAQS constant array must contain at least one entry"
      ) && ok;
  }

  if (ok) {
    console.log("  OK\n");
  } else {
    console.log();
    failures++;
  }
}

// ── Site-wide: no software-app blocks without ratings or reviews ──────────
const APP_TYPE_RE =
  /["']@type["']\s*:\s*["'](SoftwareApplication|WebApplication|MobileApplication|VideoGame)["']/;
const RATING_RE = /\b(aggregateRating|review)\b\s*["']?\s*:/;

function collectSources(dir, out = []) {
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    if (entry.name === "node_modules" || entry.name.startsWith(".")) continue;
    const full = join(dir, entry.name);
    if (entry.isDirectory()) collectSources(full, out);
    else if (
      /\.(tsx?|html)$/.test(entry.name) &&
      !/\.test\.tsx?$/.test(entry.name)
    )
      out.push(full);
  }
  return out;
}

const SITEWIDE_FILES = [
  ...collectSources(resolve(process.cwd(), "client/src")),
  resolve(process.cwd(), "client/index.html"),
  resolve(process.cwd(), "vite-plugin-prerender-seo.ts"),
].filter(existsSync);

let appTypeFailures = 0;
for (const file of SITEWIDE_FILES) {
  const src = readFileSync(file, "utf-8");
  const match = src.match(APP_TYPE_RE);
  if (match && !RATING_RE.test(src)) {
    console.error(
      `FAIL [${file.replace(process.cwd() + "/", "")}]: "${match[1]}" block without aggregateRating or review`
    );
    console.error(
      "        hint: Google rejects software-app items without ratings; use WebPage (tools) or Service (plans)"
    );
    appTypeFailures++;
  }
}
console.log(
  `Software-app schema check: ${SITEWIDE_FILES.length} files scanned, ${appTypeFailures} failing`
);
failures += appTypeFailures;

const passed = Math.max(REQUIRED_TOOLS.length - failures, 0);
console.log(
  `JSON-LD source validation: ${passed}/${REQUIRED_TOOLS.length} passed`
);

if (failures > 0) process.exit(1);
