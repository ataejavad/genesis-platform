import { getDb } from "@/db";
import { errorResponse } from "@/server/http";
import { listListings } from "@/server/marketplace";

// Public: live Persona Marketplace listings (no contact details). ?locale=it-it&industry=installers&country=IT&q=…
export async function GET(req: Request) {
  try {
    const u = new URL(req.url);
    const get = (k: string) => u.searchParams.get(k) ?? undefined;
    return Response.json({ personas: await listListings(getDb(), { locale: get("locale"), industry: get("industry"), country: get("country"), q: get("q") }) }, { headers: { "cache-control": "public, s-maxage=120" } });
  } catch (err) {
    return errorResponse(err);
  }
}
