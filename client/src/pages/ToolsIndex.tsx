import { Link } from "wouter";
import PageHead, { buildWebPageJsonLd } from "@/components/PageHead";
import { SITE_URL } from "@/lib/siteConfig";
import { trackOrganicLanding } from "@/lib/userTracking";
import { useEffect, useRef, useState } from "react";
import {
  ArrowDown,
  ArrowUpRight,
  Map,
  ReceiptText,
  Search,
  Tag,
  Wallet,
} from "lucide-react";
import PublicLayout from "@/components/PublicLayout";
import WorkPayPreview from "@/components/WorkPayPreview";

const TOOL_CATEGORIES = {
  "Earnings & cash flow": Wallet,
  "Taxes & mileage": ReceiptText,
  Selling: Tag,
  Routes: Map,
};
type ToolCategory = keyof typeof TOOL_CATEGORIES;
const ALL_TOOLS = "All tools";

/** Metadata shape for a free tool listing. */
interface ToolMeta {
  slug: string;
  title: string;
  tagline: string;
  description: string;
  category: ToolCategory;
  /** Who benefits most from this tool. */
  audience: string;
  /** Free-form keywords for the tool's schema.org description. */
  keywords: string[];
  /** Whether this tool is live and linked. */
  live: boolean;
}

/**
 * TOOLS_REGISTRY — the single source of truth for /tools.
 * Add new tools here once Keith confirms the pivot direction (WS2).
 * Each entry: unique slug, distinct search query, live=false until reviewed.
 */
const TOOLS_REGISTRY: ToolMeta[] = [
  {
    slug: "mileage-deduction-calculator",
    category: "Taxes & mileage",
    title: "Gig Worker Mileage & Deduction Calculator",
    tagline:
      "Estimate eligible business mileage using the rate for when you drove",
    description:
      "Choose a supported tax year and enter eligible miles for each verified IRS rate period. Deductions are separate from cash savings and vehicle costs.",
    audience: "Rideshare and delivery drivers, gig workers",
    keywords: [
      "mileage deduction",
      "1099 gig worker",
      "IRS mileage rate",
      "tax deduction calculator",
    ],
    live: true,
  },
  {
    slug: "earnings-consolidator",
    category: "Earnings & cash flow",
    title: "Multi-Platform Earnings Consolidator",
    tagline:
      "Add up your true hourly rate across Uber, DoorDash, Etsy, eBay, and more",
    description:
      "Compare operating profit before taxes from entered earnings, total work hours and actual estimated costs. Count shared costs and overlapping hours once.",
    audience: "Gig workers with multiple income streams",
    keywords: [
      "gig earnings calculator",
      "multi-platform income",
      "true hourly rate",
      "side hustle income",
    ],
    live: true,
  },
  {
    slug: "quarterly-tax-estimator",
    category: "Taxes & mileage",
    title: "Quarterly Estimated Tax Estimator — 1099 Self-Employed",
    tagline: "Explore an estimate for your quarterly federal tax planning.",
    description:
      "Use 2026 federal rules, household income, withholding and optional eligible prior-year tax to compare planning targets and baseline installments.",
    audience: "Freelancers, contractors, gig workers, side-hustle earners",
    keywords: [
      "quarterly estimated tax",
      "self-employed tax calculator",
      "1099 taxes",
      "safe harbor",
    ],
    live: true,
  },
  {
    slug: "reseller-break-even",
    category: "Selling",
    title: "Reseller Break-Even & Pricing Calculator",
    tagline:
      "Find your minimum sale price on eBay, Etsy, Amazon FBA, or any marketplace",
    description:
      "Enter your percentage and fixed fees, shipping and expected return losses. Compare break-even revenue, item-cost ROI and profit margin.",
    audience: "eBay, Etsy, and Amazon resellers; e-commerce sellers",
    keywords: [
      "reseller break-even calculator",
      "marketplace fee calculator",
      "eBay pricing",
      "Etsy fees",
      "returns rate",
    ],
    live: true,
  },
  {
    slug: "cashflow-tracker",
    category: "Earnings & cash flow",
    title: "Payout Timing & Cash-Flow Tracker",
    tagline: "Model deposits using your own expected bank arrival days",
    description:
      "Enter daily deposits after payout fees to model a repeating week, average month and longest gap. No universal platform schedule is assumed.",
    audience: "Full-time gig workers managing cash flow",
    keywords: [
      "gig payout schedule",
      "cash flow tracker",
      "gig worker finances",
      "income timing",
    ],
    live: true,
  },
  {
    slug: "se-tax-calculator",
    category: "Taxes & mileage",
    title: "Self-Employment Tax Calculator — 1099 Gig Workers",
    tagline: "Estimate self-employment tax and see how the calculation works.",
    description:
      "Use the 2026 Social Security cap, your W-2 wages and net profit to estimate regular SE tax and separate Additional Medicare Tax.",
    audience: "1099 contractors, freelancers, gig workers",
    keywords: [
      "self-employment tax calculator",
      "SE tax 1099",
      "gig worker taxes",
      "Schedule SE",
    ],
    live: true,
  },
  {
    slug: "gig-hourly-rate",
    category: "Earnings & cash flow",
    title: "Work Profit & Hourly Rate Calculator",
    tagline:
      "Compare delivery, rideshare and freelance work after estimated costs",
    description:
      "Enter earnings, all working hours, business miles and other costs. Choose a planning tax reserve, compare sources, and check the earnings needed for your hourly goal.",
    audience: "Delivery drivers, rideshare drivers and freelancers",
    keywords: [
      "gig worker hourly rate",
      "DoorDash earnings calculator",
      "true hourly rate",
      "earnings optimizer",
    ],
    live: true,
  },
  {
    slug: "tax-set-aside",
    category: "Taxes & mileage",
    title: "1099 Tax Set-Aside Calculator",
    tagline: "Explore a starting point for your tax set-aside.",
    description:
      "Plan a 2026 household reserve after withholding and payments, with your separately entered state/local amount. Percentage uses net profit, not gross payouts.",
    audience:
      "1099 gig workers and freelancers who want to avoid a tax-time surprise",
    keywords: [
      "how much to set aside for taxes 1099",
      "gig worker tax savings",
      "self-employment tax set aside",
      "1099 tax percentage",
    ],
    live: true,
  },
  {
    slug: "route-pulse",
    category: "Routes",
    title: "RoutePulse — AI Route & Incident Checker",
    tagline: "Review route and incident information before a trip.",
    description:
      "Enter an origin and destination to get an AI-scored route with live incident data factored in, plus a plain-language explanation of what to watch for.",
    audience: "Rideshare and delivery drivers planning a route",
    keywords: [
      "route intelligence",
      "traffic incident checker",
      "gig driver route planner",
      "AI route explanation",
    ],
    live: true,
  },
];

const CANONICAL = `${SITE_URL}/tools`;

const jsonLd = [
  ...buildWebPageJsonLd({
    canonical: CANONICAL,
    name: "Free Tools for Gig Workers & Sellers | UnifyOne",
    description:
      "Free calculators and estimators for 1099 gig workers, resellers, and multi-platform sellers. No account required.",
    breadcrumbs: [{ name: "Free Tools", item: CANONICAL }],
  }),
  {
    "@context": "https://schema.org",
    "@type": "ItemList",
    name: "Free Tools for Gig Workers and Sellers",
    description:
      "Standalone free calculators and estimators. No account required.",
    numberOfItems: TOOLS_REGISTRY.filter(t => t.live).length,
    itemListElement: TOOLS_REGISTRY.filter(t => t.live).map((tool, i) => ({
      "@type": "ListItem",
      position: i + 1,
      item: {
        "@type": "WebPage",
        name: tool.title,
        url: `${SITE_URL}/tools/${tool.slug}`,
        description: tool.description,
        isAccessibleForFree: true,
      },
    })),
  },
];

export default function ToolsIndex() {
  const [search, setSearch] = useState("");
  const [category, setCategory] = useState<ToolCategory | typeof ALL_TOOLS>(
    ALL_TOOLS
  );
  const searchInput = useRef<HTMLInputElement>(null);
  function clearFilters() {
    setSearch("");
    setCategory(ALL_TOOLS);
    searchInput.current?.focus();
  }
  const query = search.trim().toLowerCase();
  const visibleTools = TOOLS_REGISTRY.filter(
    tool =>
      (category === ALL_TOOLS || tool.category === category) &&
      [
        tool.title,
        tool.tagline,
        tool.description,
        tool.audience,
        ...tool.keywords,
      ]
        .join(" ")
        .toLowerCase()
        .includes(query)
  );
  useEffect(() => {
    trackOrganicLanding("/tools");
  }, []);
  return (
    <PublicLayout>
      <PageHead
        title="Free calculators for independent work | UnifyOne"
        description="Explore free calculators for gig earnings, mileage, tax planning, pricing, and cash flow. Enter your own numbers to see an estimate."
        canonical={CANONICAL}
        jsonLd={jsonLd}
      />
      <div className="marketing-page">
        <header className="marketing-page-heading marketing-container work-tools-intro">
          <h1>
            Free tools for
            <br />
            <em>independent work.</em>
          </h1>
          <p className="marketing-lead">
            Run the numbers on pay, taxes and expenses without an account.
          </p>
          <a href="#browse-tools" className="marketing-text-link">
            Browse all tools <ArrowDown size={16} aria-hidden="true" />
          </a>
        </header>
        <div className="marketing-container">
          <WorkPayPreview />
        </div>
        <section
          id="browse-tools"
          className="marketing-library marketing-container"
          aria-label="Browse free tools"
          tabIndex={-1}
        >
          <div className="marketing-library-controls">
            <label className="marketing-search">
              <Search size={18} aria-hidden="true" />
              <span className="sr-only">Search free tools</span>
              <input
                ref={searchInput}
                type="search"
                aria-controls="tool-results"
                onKeyDown={event => {
                  if (event.key === "Escape") {
                    event.preventDefault();
                    setSearch("");
                  }
                }}
                value={search}
                onChange={event => setSearch(event.target.value)}
                placeholder="Search mileage, hourly rate, taxes…"
              />
            </label>
            <div
              className="marketing-filters"
              role="group"
              aria-label="Tool category"
            >
              <button
                type="button"
                aria-pressed={category === ALL_TOOLS}
                onClick={() => setCategory(ALL_TOOLS)}
              >
                {ALL_TOOLS}
              </button>
              {(Object.keys(TOOL_CATEGORIES) as ToolCategory[]).map(item => (
                <button
                  key={item}
                  type="button"
                  aria-pressed={category === item}
                  onClick={() => setCategory(item)}
                >
                  {item}
                </button>
              ))}
            </div>
          </div>
          {(search || category !== ALL_TOOLS) && (
            <button
              type="button"
              className="work-tool-clear"
              onClick={clearFilters}
            >
              {category === ALL_TOOLS ? "Clear search" : "Clear filters"}
            </button>
          )}
          <p
            className="marketing-result-count"
            role="status"
            aria-live="polite"
            aria-atomic="true"
          >
            {visibleTools.length} {visibleTools.length === 1 ? "tool" : "tools"}{" "}
            of {TOOLS_REGISTRY.length}
          </p>
          {visibleTools.length ? (
            <div id="tool-results" className="marketing-tool-grid">
              {visibleTools.map(tool => {
                const Icon = TOOL_CATEGORIES[tool.category];
                return tool.live ? (
                  <Link
                    key={tool.slug}
                    href={"/tools/" + tool.slug}
                    className="marketing-tool-card"
                  >
                    <Icon size={22} aria-hidden="true" />
                    <h2>{tool.title}</h2>
                    <p>{tool.tagline}</p>
                    <span>
                      Open tool <ArrowUpRight size={16} aria-hidden="true" />
                    </span>
                  </Link>
                ) : (
                  <article className="marketing-tool-card" key={tool.slug}>
                    <h2>{tool.title}</h2>
                    <p>{tool.tagline}</p>
                    <span>Coming soon</span>
                  </article>
                );
              })}
            </div>
          ) : (
            <div id="tool-results" className="marketing-empty">
              <h2>No matching tools.</h2>
              <p>Try another phrase or clear your filters.</p>
            </div>
          )}
          <p className="marketing-library-note">
            Results depend on the numbers you enter. Estimates support planning
            and do not replace professional tax, legal, or financial advice.
          </p>
        </section>
        <section className="marketing-closing">
          <div className="marketing-container">
            <p className="marketing-eyebrow">Build on what you learn</p>
            <h2>
              One calculation today.
              <br />A better habit tomorrow.
            </h2>
            <p>
              Keep a record of your work with a free account, or explore the
              guide library.
            </p>
            <div className="marketing-actions">
              <Link href="/register" className="marketing-button">
                Start tracking for free →
              </Link>
              <Link href="/resources" className="marketing-text-link">
                Read the guides →
              </Link>
            </div>
          </div>
        </section>
      </div>
    </PublicLayout>
  );
}
