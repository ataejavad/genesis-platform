import { eq } from "drizzle-orm";
import type { Db } from "@/db";
import { partnerServices, partners, rooms } from "@/db/schema";
import { AppError, notFound } from "./errors";
import { personaSnapshot } from "./persona";
import { roomAi, LANG_NAMES } from "./room-translate";
import { roomForReader, type Viewer } from "./rooms";

/*
 * "Draft with my Persona" (Javad 2026-12-15): the member's Persona writes a reply in the member's language from the
 * room's conversation and what the Persona knows about its company. It is only a draft: it lands in the composer, the
 * person reads, edits and presses Send, and the message goes through the same filter as any other. Messages the
 * person sends from a draft carry a small "drafted with AI" mark.
 */

const MAX_TURNS = 14;

export function draftPrompt(side: "customer" | "partner", lang: string) {
  const role = side === "customer" ? "the buying company" : "the supplier";
  return [
    `You draft the next message for ${role} in a business conversation on the Legend Partner platform. Write in ${LANG_NAMES[lang] ?? lang}.`,
    "Rules:",
    "- Reply to the latest messages of the other side; be clear, polite and short (2-5 sentences or a short list).",
    "- Use only facts from the company profile and the conversation. Never invent prices, dates, quantities, names or promises; if one is needed, write a question or leave a clear gap like [price].",
    "- Never write phone numbers, e-mails, websites or ways to talk outside the platform.",
    "- Do not sign with a name; do not mention that you are an AI.",
    "Answer with the message text only.",
  ].join("\n");
}

export async function draftReply(db: Db, roomId: string, v: Viewer, lang: string) {
  if (v.side === "us") throw new AppError(400, "not_for_us", "drafts are for customers and suppliers");
  const view = await roomForReader(db, roomId, v, lang);
  if (view.room.status !== "open") throw new AppError(409, "room_closed", "this room is closed");
  const [room] = await db.select({ orgId: rooms.orgId }).from(rooms).where(eq(rooms.id, roomId));
  if (!room) throw notFound("room");
  const { ai, state } = await roomAi(db, room.orgId);
  if (!ai) throw new AppError(409, state === "paid" ? "needs_paid_model" : "ai_off", "the Persona needs the AI model switched on for this company");

  // what the Persona knows: the customer's own facts, or the supplier's services and skills
  let profile = "";
  if (v.side === "customer") {
    const snap = await personaSnapshot(db, room.orgId, lang, 30);
    if (snap) profile = [snap.summary ?? "", ...snap.facts.map((f) => `- ${f.title}${"detail" in f && f.detail ? `: ${f.detail}` : ""}`)].join("\n");
  } else {
    const [p] = await db.select({ skills: partners.skills, orgId: partners.orgId }).from(partners).where(eq(partners.id, v.partnerId));
    const services = await db.select({ title: partnerServices.title, skills: partnerServices.skills }).from(partnerServices).where(eq(partnerServices.partnerId, v.partnerId)).limit(20);
    const snap = p?.orgId ? await personaSnapshot(db, p.orgId, lang, 20) : null;
    profile = [`Skills: ${(p?.skills ?? []).join(", ")}`, ...services.map((s) => `- Service: ${s.title}`), ...(snap?.facts ?? []).map((f) => `- ${f.title}`)].join("\n");
  }
  const convo = view.messages
    .filter((m) => m.side !== "system" && m.status !== "rejected")
    .slice(-MAX_TURNS)
    .map((m) => `${m.own ? "US" : m.side === "us" ? "PLATFORM TEAM" : "OTHER SIDE"}: ${m.text}`)
    .join("\n");
  const need = view.mission?.need ? `The need: ${view.mission.need}\n\n` : "";
  const res = await ai.llm.complete({
    system: draftPrompt(v.side, lang),
    messages: [{ role: "user", content: `${need}Company profile:\n${profile || "(no profile yet)"}\n\nConversation so far:\n${convo || "(no messages yet: write a short opening message)"}` }],
    maxTokens: 600,
    tier: "standard",
    personalData: true,
    timeoutMs: 30_000,
  });
  const text = res.text.trim().replace(/^["“]|["”]$/g, "");
  if (!text) throw new AppError(502, "empty", "no draft");
  return { text };
}
