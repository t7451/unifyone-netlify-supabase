/**
 * Proxies TomTom Traffic Flow raster tiles so TOMTOM_API_KEY stays server-side.
 * Leaflet: url `/api/tomtom-traffic-tile/flow/{z}/{x}/{y}`
 * Optional: `/api/tomtom-traffic-tile/incidents/{z}/{x}/{y}`
 *
 * Logic lives in ./_lib/tomtomTile.ts so the /api/* server function can
 * serve the same path when Netlify routes the request there.
 */
import type { Context } from "@netlify/functions";
import { handleTomtomTile } from "./_lib/tomtomTile.js";

export const config = {
  path: "/api/tomtom-traffic-tile/:layer/:z/:x/:y",
};

export default async function handler(req: Request, _context: Context) {
  return handleTomtomTile(req);
}
