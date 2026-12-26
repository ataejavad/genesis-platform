import { getDb } from "@/db";
import { errorResponse } from "@/server/http";
import { marketCounts, marketList, marketTenderList, publicAgents } from "@/server/market";

/*
 * Marketplace, public read (no key, no names): GET /api/v1/market?list=demand|supply|tenders|agents&area=&country=&q=&lang=
 * Demand and Supply are posts companies chose to show; tenders come from TED with their official link.
 */
export const dynamic = "force-dynamic";
const CORS = { "access-control-allow-origin": "*" };

export async function GET(req: Request) {
  try {
    const u = new URL(req.url);
    const q = Object.fromEntries(u.searchParams);
    const db = getDb();
    const lang = q.lang ?? "en";
    const list = q.list ?? "demand";
    if (list === "tenders") return Response.json({ tenders: await marketTenderList(db, { country: q.country, area: q.area, q: q.q, lang }) }, { headers: CORS });
    if (list === "agents") return Response.json({ agents: await publicAgents(db, lang) }, { headers: CORS });
    if (list === "counts") return Response.json(await marketCounts(db), { headers: CORS });
    const kind = list === "supply" ? "offer" : "need";
    return Response.json({ [list === "supply" ? "supply" : "demand"]: await marketList(db, { ...q, kind, lang }) }, { headers: CORS });
  } catch (err) {
    return errorResponse(err);
  }
}
