/**
 * Google Analytics 4, loaded from code only after the visitor allows analytics.
 *
 * The GTM container in index.html holds no GA4 tag, so this is the one sender.
 * Do not also add this property in GTM: every page view would count twice.
 * Page views after the first come from GA4 enhanced measurement (history events).
 */
import { hasAnalyticsConsent, onConsentChange } from "./consent";

export const GA_MEASUREMENT_ID = "G-4KDPPTL31R";
const PRODUCTION_HOST = /^(www\.)?1commerce\.online$/;

type GaWindow = Window & {
  dataLayer?: unknown[];
  gtag?: (...args: unknown[]) => void;
  [key: `ga-disable-${string}`]: boolean | undefined;
};

export function isProductionHost(hostname: string) {
  return PRODUCTION_HOST.test(hostname);
}

let loaded = false;

function load(win: GaWindow, doc: Document) {
  win[`ga-disable-${GA_MEASUREMENT_ID}`] = false;
  if (loaded) return;
  loaded = true;
  const layer = (win.dataLayer = win.dataLayer ?? []);
  win.gtag = function gtag() {
    // gtag.js only reads real `arguments` objects, not arrays.
    // eslint-disable-next-line prefer-rest-params
    layer.push(arguments);
  };
  win.gtag("js", new Date());
  win.gtag("config", GA_MEASUREMENT_ID);
  const script = doc.createElement("script");
  script.async = true;
  script.src = `https://www.googletagmanager.com/gtag/js?id=${GA_MEASUREMENT_ID}`;
  doc.head.appendChild(script);
}

/** Call once from the app entry. Previews and local builds send nothing. */
export function initAnalytics(win: Window = window, doc: Document = document) {
  if (!isProductionHost(win.location.hostname)) return;
  const target = win as unknown as GaWindow;
  if (hasAnalyticsConsent()) load(target, doc);
  onConsentChange(record => {
    if (record.analytics) load(target, doc);
    else target[`ga-disable-${GA_MEASUREMENT_ID}`] = true;
  });
}

export function gaEvent(
  name: string,
  props?: Record<string, string | number | boolean>
) {
  if (!loaded || !hasAnalyticsConsent()) return;
  (window as unknown as GaWindow).gtag?.("event", name, props ?? {});
}
