import { getDb } from "@/db";
import { requireCustomer } from "@/lib/portal-auth";
import { buildExport, exportData } from "@/server/data-export";

// GDPR art. 15 and 20, and Javad's rule (2026-12-17): everything the company built here is theirs to take anywhere.
// Default: one ZIP (Persona, records, tables, files; ?part=N for further file parts). ?format=json: the data file only.
export async function GET(req: Request) {
  const { org, user, lang } = await requireCustomer();
  const db = getDb();
  const url = new URL(req.url);
  if (url.searchParams.get("format") === "json") {
    const data = await exportData(db, org.id);
    return new Response(JSON.stringify(data, null, 2), {
      headers: { "content-type": "application/json; charset=utf-8", "content-disposition": `attachment; filename="${org.slug}-data.json"`, "cache-control": "no-store" },
    });
  }
  const out = await buildExport(db, { type: "user", id: user.id }, org.id, { lang, part: Number(url.searchParams.get("part")) || 1 });
  return new Response(new Uint8Array(out.bytes), {
    headers: { "content-type": "application/zip", "content-disposition": `attachment; filename="${out.filename}"`, "cache-control": "no-store", "x-content-type-options": "nosniff" },
  });
}
