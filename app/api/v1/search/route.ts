import { getDb } from "@/db";
import { errorResponse } from "@/server/http";
import { search } from "@/server/search";

// Public: search by meaning over our public catalogue (industries, hubs, offerings, pages). ?q=…&locale=it-it&limit=8
export async function GET(req: Request) {
  try {
    const u = new URL(req.url);
    const kinds = u.searchParams.get("kinds");
    const res = await search(getDb(), { q: u.searchParams.get("q") ?? "", locale: u.searchParams.get("locale") ?? undefined, limit: u.searchParams.get("limit") ?? undefined, kinds: kinds ? kinds.split(",") : undefined });
    return Response.json(res, { headers: { "cache-control": "public, s-maxage=300" } });
  } catch (err) {
    return errorResponse(err);
  }
}
