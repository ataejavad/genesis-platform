import { z } from "zod";
import { chatEnabled, chatTurn } from "@/agents/checkup-chat";
import { LOCALES, isLocale } from "@/config/locales";
import { getDb } from "@/db";
import { runAgent } from "@/server/agents";
import { AppError } from "@/server/errors";
import { errorResponse } from "@/server/http";
import { checkupDefsFor } from "@/ui/site/checkup-defs";

const input = z.object({
  locale: z.string(),
  industry: z.string().nullable(),
  answers: z.record(z.string(), z.union([z.string(), z.array(z.string())])),
  transcript: z.array(z.object({ role: z.enum(["user", "assistant"]), text: z.string().max(2000) })).min(1).max(80),
});

// Public: one conversation turn by Claude. Off (404) until ANTHROPIC_API_KEY is set; the browser then uses the scripted chat.
export async function POST(req: Request) {
  try {
    if (!chatEnabled()) throw new AppError(404, "not_found", "AI conversation is off");
    const body = input.parse(await req.json());
    const locale = isLocale(body.locale) ? body.locale : "en-gb";
    const defs = await checkupDefsFor(locale);
    return Response.json(await runAgent(getDb(), "checkup-chat", "turn", () => chatTurn({ ...body, lang: LOCALES[locale].lang, defs })));
  } catch (err) {
    return errorResponse(err);
  }
}
