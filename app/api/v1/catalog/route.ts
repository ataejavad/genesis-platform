import { getDb } from "@/db";
import { errorResponse } from "@/server/http";
import { publicOfferings } from "@/server/public-catalog";

// Machine-readable catalogue for buyer agents (doc 06 §3و): every package with its price, monthly fee,
// milestones and the acceptance criteria we guarantee. Orders go to POST /api/v1/orders. Same data as the MCP server.
export async function GET() {
  try {
    return Response.json(await publicOfferings(getDb()));
  } catch (err) {
    return errorResponse(err);
  }
}
