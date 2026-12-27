import { getDb } from "@/db";
import { revalidatePublished } from "@/lib/revalidate";
import { adminChatFromEnv, handlePress, sendWaitingAsks } from "@/server/admin-chat";
import { adminIndustryCommand } from "@/server/industry-intake";

// Button presses and typed commands from the founder's chat app (Telegram's webhook URL; the adapter checks the secret).
export async function POST(req: Request) {
  const chat = adminChatFromEnv();
  if (!chat) return new Response("admin chat not configured", { status: 503 });
  const body = await req.json().catch(() => null);
  const press = await chat.readPress(req.headers, body);
  if (press === "forbidden") return new Response("forbidden", { status: 403 });
  if (press) {
    const db = getDb();
    const status = await handlePress(db, press, ({ content }) => revalidatePublished(content));
    // a press on an older text: the current version goes out right away
    if (status === "stale") await sendWaitingAsks(db, chat, 3).catch(() => null);
    return Response.json({ ok: true });
  }
  // "/industry bakeries, Italy" (or "صنف …"): a new industry × country from one sentence
  const typed = chat.readText ? await chat.readText(req.headers, body) : null;
  if (typed && typed !== "forbidden" && typed.allowed) {
    const answer = await adminIndustryCommand(getDb(), typed.by, typed.text).catch((err) => `⚠ ${err instanceof Error ? err.message : "failed"}`);
    if (answer) await typed.reply(answer).catch(() => null);
  }
  return Response.json({ ok: true });
}
