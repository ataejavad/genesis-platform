import { jsonrepair } from "jsonrepair";
import type { Env } from "../registry";
import { chosen, KINDS, providerStatus } from "../registry";
import { anthropicLlm } from "./anthropic";
import { geminiLlm } from "./gemini";
import { mockLlm } from "./mock";
import { openAiCompatibleLlm } from "./openai-compatible";
import type { Llm, LlmRequest } from "./types";

export type { Llm, LlmMessage, LlmRequest, LlmResult } from "./types";

/*
 * The AI model behind every agent. Agents call `llm().complete({...})` with our own request shape; which company
 * answers is LLM_PROVIDER (anthropic | gemini | openai-compatible | mock), picked automatically from the keys when unset.
 * Web search is a capability: agents that need it are off when the active provider has none.
 */

let override: Llm | null = null;
/** Tests: answer every agent call with this adapter (pass null to reset). */
export function setLlmForTests(l: Llm | null) {
  override = l;
}
/** The test adapter, when one is set. */
export const llmTestOverride = () => override;

function byId(id: string, env: Env): Llm {
  switch (id) {
    case "anthropic":
      return anthropicLlm(env);
    case "gemini":
      return geminiLlm(env);
    case "openai-compatible":
      return openAiCompatibleLlm(env);
    default:
      return mockLlm();
  }
}

/**
 * Second AI provider for when the first one is out of free quota or busy (429 / 503 / timeout): LLM_FALLBACK_PROVIDER
 * (gemini | anthropic | openai-compatible) with its own keys; an OpenAI-compatible fallback reads LLM_FALLBACK_BASE_URL,
 * LLM_FALLBACK_API_KEY, LLM_FALLBACK_MODEL (e.g. a free Groq / OpenRouter / Mistral model). Spreads the load over two
 * free quotas instead of one. Prompts marked personalData never go to it unless LLM_FALLBACK_PERSONAL_DATA=1.
 */
export function fallbackLlm(env: Env = process.env): Llm | null {
  const id = env.LLM_FALLBACK_PROVIDER?.trim();
  if (!id || id === chosen("llm", env)) return null;
  if (id === "openai-compatible") {
    if (!env.LLM_FALLBACK_BASE_URL || !env.LLM_FALLBACK_API_KEY || !env.LLM_FALLBACK_MODEL) return null;
    return openAiCompatibleLlm({ LLM_BASE_URL: env.LLM_FALLBACK_BASE_URL, LLM_API_KEY: env.LLM_FALLBACK_API_KEY, LLM_MODEL: env.LLM_FALLBACK_MODEL, LLM_MODEL_LIGHT: env.LLM_FALLBACK_MODEL_LIGHT });
  }
  if (id === "gemini" && env.GEMINI_API_KEY) return geminiLlm({ ...env, LLM_PROVIDER: "gemini", LLM_MODEL: env.LLM_FALLBACK_MODEL });
  if (id === "anthropic" && env.ANTHROPIC_API_KEY) return anthropicLlm({ ...env, LLM_PROVIDER: "anthropic", LLM_MODEL: env.LLM_FALLBACK_MODEL });
  return null;
}

/** Errors that mean "this provider cannot answer now" (quota, busy, timeout), not "the request is wrong". */
export const isCapacityError = (err: unknown) => /\b(429|503|504)\b|quota|rate.?limit|overloaded|high demand|timeout|no answer within/i.test(err instanceof Error ? err.message : String(err));

export function withFallback(primary: Llm, second: Llm | null, env: Env = process.env): Llm {
  if (!second) return primary;
  return {
    ...primary,
    // web search only where the first provider has it (the fallback answers without it)
    async complete(req: LlmRequest) {
      try {
        return await primary.complete(req);
      } catch (err) {
        if (!isCapacityError(err) || (req.personalData && env.LLM_FALLBACK_PERSONAL_DATA !== "1")) throw err;
        const r = await second.complete(second.webSearch ? req : { ...req, webSearch: undefined });
        return { ...r, model: `${r.model} (fallback: ${primary.provider} busy)` };
      }
    },
  };
}

export function llm(env: Env = process.env): Llm {
  if (override) return override;
  const id = chosen("llm", env);
  const primary = byId(id, env);
  return id === "mock" ? primary : withFallback(primary, fallbackLlm(env), env);
}

/**
 * One named provider + model, ignoring LLM_PROVIDER (Cockpit › API & connections › Chat AI model picks it per use).
 * `model` empty = that provider's default (LLM_MODEL when LLM_PROVIDER is the same provider).
 */
export function llmFor(id: string, model: string | null | undefined, env: Env = process.env): Llm {
  if (override) return override;
  const m = model?.trim() || (env.LLM_PROVIDER === id || id === "openai-compatible" ? env.LLM_MODEL : undefined);
  const primary = byId(id, { ...env, LLM_PROVIDER: id, LLM_MODEL: m });
  return id === "mock" ? primary : withFallback(primary, fallbackLlm({ ...env, LLM_PROVIDER: id }), env);
}

/** Keys missing for a provider, and whether its terms allow personal data (false = a free tier that may train on prompts). */
export function llmProviderInfo(id: string, env: Env = process.env) {
  const opt = KINDS.find((k) => k.kind === "llm")!.options.find((o) => o.id === id);
  if (!opt || opt.fallback) return { known: Boolean(opt), connected: false, missing: [] as string[], personalDataOk: false, label: opt?.label ?? id };
  const missing = opt.keys.filter((k) => !env[k]);
  return { known: true, connected: missing.length === 0, missing, personalDataOk: !opt.personalData || env[opt.personalData] === "1", label: opt.label };
}

/** True when a real model is connected (and, if asked, it can search the web). The mock never counts. */
export function llmEnabled(need: { webSearch?: boolean; personalData?: boolean } = {}, env: Env = process.env) {
  if (override) return !need.webSearch || override.webSearch;
  const s = providerStatus("llm", env);
  if (!s.connected) return false;
  // personal data only where the provider's terms allow it (a free tier that trains on prompts does not)
  const gate = KINDS.find((k) => k.kind === "llm")!.options.find((o) => o.id === s.id)?.personalData;
  if (need.personalData && gate && env[gate] !== "1") return false;
  return !need.webSearch || llm(env).webSearch;
}

/** Text of the last JSON object (or array) in a reply, fenced ```json first. */
export function extractJson(text: string, open: "{" | "[" = "{"): unknown {
  const fenced = [...text.matchAll(/```json\s*([\s\S]*?)```/g)].at(-1)?.[1];
  const close = open === "{" ? "}" : "]";
  const raw = fenced ?? text.slice(text.indexOf(open), text.lastIndexOf(close) + 1);
  // say what came back instead of "Unexpected end of JSON input" (road haulage GB, 2026-12-31)
  if (!raw.trim()) throw new Error(`the answer had no JSON in it (${text.trim().length} chars${text.trim() ? `, ends ${JSON.stringify(text.trim().slice(-60))}` : ""})`);
  try {
    return JSON.parse(raw);
  } catch (err) {
    // small models often leave a trailing comma before } or ]: the one repair that cannot change a value
    const fixed = raw.replace(/,(\s*[}\]])/g, "$1");
    try {
      return JSON.parse(fixed);
    } catch {
      // long answers (a whole trade pack, 25k characters) slip on syntax: a quote inside a text left unescaped, a
      // missing comma, a comment. jsonrepair fixes the syntax only; the schema check after it still judges the content.
      try {
        return JSON.parse(jsonrepair(raw));
      } catch {
        throw err;
      }
    }
  }
}

/** One call that must end normally; refusals and cut-off answers become errors. Returns the text. */
export async function ask(req: LlmRequest, what = "answer"): Promise<string> {
  const r = await llm().complete(req);
  if (r.stop === "refusal") throw new Error(`${what} refused by the model`);
  if (r.stop === "max_tokens") throw new Error(`${what} was cut off (max_tokens)`);
  return r.text;
}
