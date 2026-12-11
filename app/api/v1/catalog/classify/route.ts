import { z } from "zod";
import { getDb } from "@/db";
import { classifyText } from "@/server/catalog";
import { errorResponse } from "@/server/http";

// Public: free text about a company → one NACE Rev. 2.1 class (+ our industry when we serve it). Used by sign-up.
const input = z.object({ text: z.string().trim().min(3).max(300), lang: z.string().regex(/^[a-z]{2}$/).default("en") });

export async function POST(req: Request) {
  try {
    const { text, lang } = input.parse(await req.json());
    return Response.json({ found: await classifyText(getDb(), text, lang) });
  } catch (err) {
    return errorResponse(err);
  }
}
