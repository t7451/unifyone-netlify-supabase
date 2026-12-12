import { useId } from "react";
import { cn } from "@/lib/utils";
import { trackOutboundClick } from "@/lib/behaviorTracking";
import {
  AFFILIATE_DISCLOSURE,
  EXPLICIT_PARTNER_OFFERS,
  type ExplicitPartnerOfferId,
  offersForCategories,
  offersForTool,
  type OfferCategory,
  type PartnerOffer,
} from "@/content/partnerOffers";

interface PartnerOffersProps {
  /** Explicitly place one verified affiliate offer. */
  offerId?: ExplicitPartnerOfferId;
  /** Resolve offers from a tool slug (uses TOOL_OFFER_CATEGORIES). */
  toolSlug?: string;
  /** Or pass explicit categories (used by comparison/guide pages). */
  categories?: OfferCategory[];
  /** Max offers to show. */
  limit?: number;
  /** Section heading. */
  heading?: string;
  className?: string;
}

/**
 * PartnerOffers -- contextual, disclosed affiliate/partner cards.
 *
 * Renders nothing when no offers match, so it is safe to drop anywhere.
 * All offer links are rel="sponsored nofollow noopener". Explicit offers
 * use only the site's consent-gated outbound listener to avoid counting
 * clicks twice; the default category offer handlers are unchanged.
 */
export default function PartnerOffers({
  offerId,
  toolSlug,
  categories,
  limit = 2,
  heading = "Recommended tools for gig workers",
  className,
}: PartnerOffersProps) {
  const disclosureId = useId();
  const offers: PartnerOffer[] = offerId
    ? [EXPLICIT_PARTNER_OFFERS[offerId]]
    : toolSlug
      ? offersForTool(toolSlug, limit)
      : categories
        ? offersForCategories(categories, limit)
        : [];

  if (offers.length === 0) return null;

  return (
    <section
      className={cn("mt-12 border-t pt-8", className)}
      aria-label={offerId ? heading : "Recommended partner tools"}
    >
      <div className="mb-4 flex items-baseline justify-between gap-4">
        <h2 className="text-sm font-semibold text-muted-foreground">
          {heading}
        </h2>
        <span className="shrink-0 text-[11px] uppercase tracking-wide text-muted-foreground/70">
          Partner offers
        </span>
      </div>

      {offerId && (
        <p id={disclosureId} className="mb-3 text-xs text-muted-foreground">
          Affiliate link: UnifyOne may earn a commission if you use this link.
        </p>
      )}

      <ul
        className={cn(
          "grid gap-3",
          offerId ? "list-none p-0" : "sm:grid-cols-2"
        )}
      >
        {offers.map(o => (
          <li key={o.id}>
            <a
              href={o.url}
              target="_blank"
              rel="sponsored nofollow noopener"
              aria-describedby={offerId ? disclosureId : undefined}
              onClick={offerId ? undefined : () => trackOutboundClick(o.url)}
              className="flex h-full flex-col rounded-lg border bg-card p-4 transition-colors hover:border-primary"
            >
              <span className="text-sm font-semibold text-foreground">
                {o.name}
              </span>
              <span className="mt-1 flex-1 text-sm text-muted-foreground">
                {o.blurb}
              </span>
              <span className="mt-3 text-sm font-medium text-primary">
                {o.cta} &rarr;
              </span>
            </a>
          </li>
        ))}
      </ul>

      {!offerId && (
        <p className="mt-4 text-xs leading-relaxed text-muted-foreground/80">
          {AFFILIATE_DISCLOSURE}
        </p>
      )}
    </section>
  );
}
