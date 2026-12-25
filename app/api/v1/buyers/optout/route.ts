import { getDb } from "@/db";
import { buyerOptOut } from "@/server/buyer-send";

const page = (text: string) =>
  new Response(`<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width"><meta name="robots" content="noindex"><title>OK</title><body style="font:16px system-ui;max-width:32rem;margin:15vh auto;padding:0 16px">${text}</body>`, {
    headers: { "content-type": "text/html; charset=utf-8" },
  });

// The link at the end of every email the buyer finder sends for a company (and the mail client's one-click unsubscribe).
async function handle(req: Request) {
  try {
    await buyerOptOut(getDb(), new URL(req.url).searchParams.get("t") ?? "");
    return page("✓ Fatto: non riceverà altri messaggi. / Erledigt: Sie erhalten keine weiteren Nachrichten. / Done: you will not receive more messages.");
  } catch {
    return page("Link non valido. / Ungültiger Link. / Invalid link.");
  }
}
export const GET = handle;
export const POST = handle;
