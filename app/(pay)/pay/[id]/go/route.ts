import { getDb } from "@/db";
import { checkPayToken, startCheckout } from "@/server/payments";

// The pay page's button: re-checks the request and sends the customer to the payment provider's page.
export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const f = await req.formData();
  const s = String(f.get("s") ?? "");
  const back = new URL(`/pay/${id}?s=${encodeURIComponent(s)}`, req.url);
  if (!/^[0-9a-f-]{36}$/.test(id) || !checkPayToken("i", id, s)) return new Response("Not found", { status: 404 });
  try {
    const url = await startCheckout(getDb(), id, { save: f.get("save") === "on", ip: req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ?? null });
    return Response.redirect(url, 303);
  } catch (err) {
    console.error("checkout", id, err);
    back.searchParams.set("err", "1");
    return Response.redirect(back, 303);
  }
}
