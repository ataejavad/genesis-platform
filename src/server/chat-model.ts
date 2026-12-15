import { and, count, eq } from "drizzle-orm";
import type { Db, DbOrTx } from "@/db";
import { organizations, partners, personaPeople } from "@/db/schema";
import { type Llm, llmFor, llmProviderInfo, llmTestOverride } from "@/providers/llm";
import { chosen, type Env, KINDS } from "@/providers/registry";
import type { Actor } from "./actor";
import { redact } from "./redact";
import { getSwitch, setSwitch } from "./switches";

/*
 * Which AI model answers in the customer and partner chat (Javad 2026-12-15: "switch model any time, no code change").
 * Cockpit › API & connections › Chat AI model sets it: on/off, provider (any llm adapter in src/providers/llm) and
 * an optional model name. No setting = on, with the site's default provider (LLM_PROVIDER).
 *
 * Privacy: a provider whose terms let it train on prompts (free Gemini, gate GEMINI_PAID_TIER) answers only demo and
 * test accounts, and even then names, emails, phones, IBANs, tax ids and addresses are hidden before sending. Real
 * customers and partners get the built-in word rules until a paid model is set; ops-watch reminds Javad as soon as a
 * real customer or partner exists while the chat runs on a free model.
 */

export const CHAT_MODEL_SWITCH = "ai:chat-model";

export type ChatModel = {
  on: boolean;
  provider: string;
  model: string | null;
  label: string;
  connected: boolean;
  missing: string[];
  /** false = free tier: only demo/test accounts, details hidden */
  personalDataOk: boolean;
  fromCockpit: boolean;
};

export const chatProviders = () => KINDS.find((k) => k.kind === "llm")!.options.filter((o) => !o.fallback && o.state === "ready").map((o) => ({ id: o.id, label: o.label }));

/** "gemini" or "gemini:gemini-2.5-pro" → provider + model. */
export function parseChoice(note: string | null | undefined, env: Env = process.env) {
  const [p, ...rest] = (note ?? "").trim().split(":");
  const provider = p && chatProviders().some((o) => o.id === p) ? p : chosen("llm", env);
  return { provider, model: rest.join(":").trim() || null };
}

export async function chatModel(db: DbOrTx, env: Env = process.env): Promise<ChatModel> {
  const s = await getSwitch(db, CHAT_MODEL_SWITCH);
  const { provider, model } = parseChoice(s?.note, env);
  const info = llmProviderInfo(provider, env);
  return { on: s ? s.enabled : true, provider, model, label: info.label, connected: info.connected, missing: info.missing, personalDataOk: info.personalDataOk, fromCockpit: Boolean(s) };
}

export async function setChatModel(db: Db, actor: Actor, input: { on: boolean; provider: string; model?: string | null }) {
  if (!chatProviders().some((o) => o.id === input.provider)) throw new Error(`Unknown AI provider "${input.provider}"`);
  const model = input.model?.trim().replace(/[^\w.:/@-]/g, "").slice(0, 80) || null;
  await setSwitch(db, actor, CHAT_MODEL_SWITCH, input.on, model ? `${input.provider}:${model}` : input.provider);
}

export type ChatAi = { llm: Llm; hide: boolean; provider: string };

/**
 * The model for one chat turn, or null (word rules answer). `demo` = the customer org or partner is demo/test data.
 * `hide` = remove personal details before sending (free tier).
 */
export async function chatAi(db: DbOrTx, who: { demo: boolean }, env: Env = process.env): Promise<ChatAi | null> {
  const test = llmTestOverride();
  if (test) return { llm: test, hide: false, provider: test.provider };
  const m = await chatModel(db, env);
  if (!m.on || !m.connected) return null;
  if (!m.personalDataOk && !who.demo) return null;
  return { llm: llmFor(m.provider, m.model, env), hide: !m.personalDataOk, provider: m.provider };
}

/** Text with the given names and every identifier replaced by placeholders, when `hide` is on. */
export function hideDetails(hide: boolean, text: string, known: { company: string[]; people: string[] }) {
  return hide ? redact(text, known).clean : text;
}

/** The model's reply back in the customer's words: their company name instead of [CUSTOMER], other placeholders out. */
export function unhide(text: string, company: string) {
  return text
    .replace(/\[CUSTOMER\]/g, company)
    .replace(/\s*\[(?:PERSON|EMAIL|PHONE|LINK|IBAN|TAX ID|ADDRESS)\]/g, "")
    .replace(/ {2,}/g, " ")
    .trim();
}

/** Rule added to the prompt when details are hidden. */
export const HIDDEN_RULE =
  "Some details were replaced with placeholders such as [CUSTOMER], [PERSON], [EMAIL], [PHONE], [IBAN] before you saw them. Never write a placeholder: say \"you\" or \"your company\" instead, and if a hidden detail is needed, say the team will confirm it.";

/** Real (not demo) customers and partners who would get no AI because the chat model is a free tier. */
export async function realPeopleOnFreeModel(db: DbOrTx, env: Env = process.env) {
  const m = await chatModel(db, env);
  if (!m.on || !m.connected || m.personalDataOk) return null;
  const [o] = await db.select({ n: count() }).from(organizations).where(and(eq(organizations.demo, false), eq(organizations.kind, "customer")));
  const [p] = await db.select({ n: count() }).from(partners).where(and(eq(partners.demo, false), eq(partners.status, "active")));
  return { model: m, customers: Number(o?.n ?? 0), partners: Number(p?.n ?? 0) };
}

/** Names of the customer's people we know (Persona people), to hide on a free tier. */
export async function peopleNames(db: DbOrTx, orgId: string) {
  return (await db.select({ name: personaPeople.name }).from(personaPeople).where(eq(personaPeople.orgId, orgId)).limit(200)).map((p) => p.name);
}
