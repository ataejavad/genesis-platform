/*
 * Agent registry (step 9, doc 15 §6ز; value filter 2026-10-22): every agent has one KPI tied to customers or cost,
 * a target and a monthly € budget. Over budget → it rests until next month. KPI under target for two weeks (with
 * spend) → Javad decides keep / stop in the daily brief. Javad's switches live in the database (agent_settings).
 */

export type KpiId = "costPerLead" | "costPerReply" | "unlockRate" | "costPerActiveCustomer" | "costPerActivePartner" | "judgeAgreement" | "costPerConversation" | "costPerAdoption" | "costPerSubscriber" | "costPerKeptSolution" | "costPerChatLead" | "costPerKeptFact" | "costPerPersonaRequest" | "costPerFutureLead" | "costPerKeptBuyer" | "costPerPreviewLead";

export type AgentDef = {
  id: string;
  name: string;
  /** what it does for the company, in one line */
  job: string;
  /** where it runs */
  runs: "app" | "script" | "github";
  kpi: { id: KpiId; label: string; target: number; better: "lower" | "higher"; unit: "€" | "%" };
  budgetEur: number;
};

export const AGENTS: AgentDef[] = [
  { id: "hub-research", name: "Hub research", job: "Hub factory step 2: researches each industry × country site on the web (rules, deadlines, news + impact), one site per day on the free quota", runs: "app", kpi: { id: "costPerLead", label: "€ per hub lead", target: 5, better: "lower", unit: "€" }, budgetEur: 30 },
  { id: "trade-pack-writer", name: "Trade-pack writer", job: "Hub factory step 5: writes a new industry's page pack natively in each language from its research and culture profile; checked, then a person approves", runs: "app", kpi: { id: "costPerLead", label: "€ per hub lead", target: 5, better: "lower", unit: "€" }, budgetEur: 10 },
  { id: "translator", name: "Translator", job: "Hub factory step 3: fills the languages each industry site is published in (light model, cached per sentence, figures checked)", runs: "app", kpi: { id: "costPerLead", label: "€ per hub lead", target: 1, better: "lower", unit: "€" }, budgetEur: 3 },
  { id: "company-research", name: "Company research", job: "Researches prospects, writes persona and first line", runs: "script", kpi: { id: "costPerReply", label: "€ per prospect reply", target: 25, better: "lower", unit: "€" }, budgetEur: 60 },
  { id: "checkup-chat", name: "Check-up chat", job: "Runs the free check-up conversation", runs: "app", kpi: { id: "unlockRate", label: "check-ups unlocked", target: 30, better: "higher", unit: "%" }, budgetEur: 20 },
  { id: "site-chat", name: "Site chat", job: "Answers any visitor question in the corner chat, short, from our catalogue; steers to the check or a person", runs: "app", kpi: { id: "costPerChatLead", label: "€ per lead from the site chat", target: 1, better: "lower", unit: "€" }, budgetEur: 3 },
  { id: "persona-reader", name: "Persona reader", job: "Reads a customer's website, files or text and suggests facts for its Persona; the customer keeps or drops each one", runs: "app", kpi: { id: "costPerKeptFact", label: "€ per fact a customer kept", target: 0.05, better: "lower", unit: "€" }, budgetEur: 3 },
  { id: "persona-rep", name: "Public Persona", job: "Answers visitors and outside AI assistants on behalf of a listed company, only from what the company made public; steers to a request", runs: "app", kpi: { id: "costPerPersonaRequest", label: "€ per request a Persona received", target: 1, better: "lower", unit: "€" }, budgetEur: 3 },
  { id: "checkup-advisor", name: "Check-up advisor", job: "Writes the three-sentence advice in the report", runs: "app", kpi: { id: "unlockRate", label: "check-ups unlocked", target: 30, better: "higher", unit: "%" }, budgetEur: 10 },
  { id: "portal-advisor", name: "Customer advisor", job: "Answers customers in their dashboard chat", runs: "app", kpi: { id: "costPerActiveCustomer", label: "€ per active customer / month", target: 5, better: "lower", unit: "€" }, budgetEur: 20 },
  { id: "partner-advisor", name: "Partner advisor", job: "Answers partners in their portal chat", runs: "app", kpi: { id: "costPerActivePartner", label: "€ per active partner / month", target: 3, better: "lower", unit: "€" }, budgetEur: 15 },
  { id: "qa-judge", name: "QA judge", job: "Checks deliveries against the protocol before customers see them", runs: "app", kpi: { id: "judgeAgreement", label: "agreement with human review", target: 85, better: "higher", unit: "%" }, budgetEur: 25 },
  { id: "ai-scout", name: "AI scout", job: "Monthly: new AI that takes over a person's step or cuts a partner cost", runs: "app", kpi: { id: "costPerAdoption", label: "€ per adopted idea", target: 20, better: "lower", unit: "€" }, budgetEur: 10 },
  { id: "media-writer", name: "Media writer", job: "Weekly: LinkedIn posts, a video script and the newsletter issue (news + our impact take)", runs: "app", kpi: { id: "costPerSubscriber", label: "€ per new newsletter subscriber", target: 1, better: "lower", unit: "€" }, budgetEur: 5 },
  { id: "future-writer", name: "Future writer", job: "Every 2 weeks: one future-research piece for Insights (future of work, business, agentic commerce, autonomous companies) with named sources and 3 steps for a company; Javad approves, translations publish by themselves", runs: "app", kpi: { id: "costPerFutureLead", label: "€ per subscriber, lead or check-up from future research", target: 2, better: "lower", unit: "€" }, budgetEur: 2 },
  { id: "solutions-radar", name: "Solutions radar", job: "Daily: new products and tech news → problem solved, industries, resell / build / ignore; feeds posts, hubs, marketplace", runs: "app", kpi: { id: "costPerKeptSolution", label: "€ per solution Javad keeps", target: 1, better: "lower", unit: "€" }, budgetEur: 3 },
  { id: "buyer-finder", name: "Buyer finder", job: "For a company on the platform (and for us): finds likely buyers outside it on the map, reads the best ones' websites, writes the reason and the first message; the company keeps or drops, we approve, the company sends", runs: "app", kpi: { id: "costPerKeptBuyer", label: "€ per buyer a company kept", target: 0.5, better: "lower", unit: "€" }, budgetEur: 3 },
  { id: "buyer-preview", name: "Hero buyer preview", job: "Home page hero: a visitor gives website, who buys and where; shows a few real possible buyers (map + public tenders, no AI) with reason and source; capped per visitor and per day", runs: "app", kpi: { id: "costPerPreviewLead", label: "€ per visitor who asked for the list", target: 0.5, better: "lower", unit: "€" }, budgetEur: 3 },
  { id: "whatsapp-agent", name: "WhatsApp agent", job: "Answers prospects on WhatsApp", runs: "app", kpi: { id: "costPerConversation", label: "€ per conversation", target: 0.5, better: "lower", unit: "€" }, budgetEur: 15 },
];

export const agentDef = (id: string) => AGENTS.find((a) => a.id === id);
