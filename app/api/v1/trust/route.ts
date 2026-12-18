import { getDb } from "@/db";
import { errorResponse } from "@/server/http";
import { verifyCompany } from "@/server/trust";

// Public (trust hub): "is this company verified by Legend Partner?" ?persona=<marketplace id> or ?vat=IT01234567890.
// Only companies that chose to show their badge; we say what we checked and when, never the documents.
export async function GET(req: Request) {
  try {
    const u = new URL(req.url);
    const res = await verifyCompany(getDb(), { persona: u.searchParams.get("persona"), vat: u.searchParams.get("vat") });
    return Response.json(res, { headers: { "cache-control": "public, s-maxage=300" } });
  } catch (err) {
    return errorResponse(err);
  }
}
