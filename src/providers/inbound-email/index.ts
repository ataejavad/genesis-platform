import type { Env } from "../registry";
import { chosen } from "../registry";
import { brevoInbound } from "./brevo";

/*
 * Replies by email, provider-agnostic. INBOUND_EMAIL_PROVIDER = brevo | none (auto: brevo when its keys are set).
 * Room emails carry a Reply-To on our reply subdomain (r-<member>-<signature>@INBOUND_EMAIL_DOMAIN); the provider
 * receives the mail (MX records) and posts it to /api/email/inbound?key=INBOUND_EMAIL_SECRET. Each adapter only turns
 * the vendor's payload into our InboundMail; what happens next is business code (src/server/inbound-email.ts).
 */
export type InboundMail = {
  /** every address the mail was sent to (To + Cc + envelope recipients), lower case */
  to: string[];
  from: string;
  subject: string;
  /** the new text only, without the quoted earlier mail when the provider can tell */
  text: string;
  spam: boolean;
};
export type InboundEmail = {
  provider: string;
  domain: string;
  secret: string;
  parse: (payload: unknown) => InboundMail[];
  /** one-time: tells the provider where to post mail for our domain (Cockpit › API & connections button); safe to press again */
  setup?: (url: string) => Promise<string>;
};

export function inboundFromEnv(env: Env = process.env): InboundEmail | null {
  switch (chosen("inbound_email", env)) {
    case "brevo":
      return env.INBOUND_EMAIL_DOMAIN && env.INBOUND_EMAIL_SECRET ? brevoInbound(env.INBOUND_EMAIL_DOMAIN, env.INBOUND_EMAIL_SECRET, env.BREVO_API_KEY) : null;
    default:
      return null;
  }
}

/** Cuts the quoted earlier mail from a plain-text reply ("On … wrote:", "> …", "-----Original Message-----"). */
export function stripQuoted(text: string) {
  const lines = text.replace(/\r\n/g, "\n").split("\n");
  const out: string[] = [];
  for (const l of lines) {
    if (/^\s*>/.test(l)) break;
    if (/^\s*(On|Il|Am|Le|El)\b.{0,200}(wrote|ha scritto|schrieb|a écrit|escribió)\s*:\s*$/i.test(l)) break;
    if (/^\s*-{2,}\s*(Original Message|Messaggio originale|Ursprüngliche Nachricht)/i.test(l)) break;
    if (/^\s*(From|Da|Von):\s.+/i.test(l) && out.length) break;
    out.push(l);
  }
  return out.join("\n").trim();
}
