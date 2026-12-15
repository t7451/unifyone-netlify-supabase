/** One anonymous "estimate completed" count per page load, production only. */
import { isProductionHost } from "./ga";
import { trackToolUsage } from "./userTracking";

let sent = false;

export function reportEstimateCompleted() {
  if (sent) return;
  sent = true;
  trackToolUsage("quarterly-tax-estimator", "result");
  if (!isProductionHost(window.location.hostname)) return;
  // A plain request keeps the public page free of the app's API client.
  void fetch("/api/trpc/toolUsage.completed", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ json: { tool: "quarterly-tax-estimator" } }),
    keepalive: true,
  }).catch(() => {});
}
