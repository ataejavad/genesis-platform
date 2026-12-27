import type { Usage } from "@/agents/meter";

export type LlmMessage = { role: "user" | "assistant"; content: string };

/** Our own request shape. Adapters map it to their vendor and ignore what they cannot do (effort, thinking). */
export type LlmRequest = {
  system?: string;
  messages: LlmMessage[];
  maxTokens: number;
  /** how hard the model should think; adapters translate or ignore */
  effort?: "low" | "medium" | "high";
  thinking?: boolean;
  /** server-side web search with at most this many searches (only providers with webSearch) */
  webSearch?: { maxUses: number };
  timeoutMs?: number;
  /** wall-clock end for the whole call, retries and fallback models included (a web request on the host ends at 300 s) */
  deadline?: number;
  /**
   * Model router (2026-12-11): light = short, simple jobs (translation, classification, short chat answers) on the
   * cheapest/fastest model with the most free quota; standard = default; deep = long research and writing.
   */
  tier?: "light" | "standard" | "deep";
  /** the prompt carries personal data: never sent to the fallback provider unless LLM_FALLBACK_PERSONAL_DATA=1 */
  personalData?: boolean;
};

export type LlmResult = { text: string; stop: "end" | "refusal" | "max_tokens"; usage: Usage; model: string };

export type Llm = {
  provider: string;
  model: string;
  webSearch: boolean;
  complete: (req: LlmRequest) => Promise<LlmResult>;
};
