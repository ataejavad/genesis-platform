import { mailerFromEnv as providerMailer } from "@/providers/email";
import type { Env } from "@/providers/registry";
import { withBrandedLayout } from "./email-layout";

/*
 * Email for business code. The company that sends it lives in src/providers/email (EMAIL_PROVIDER);
 * without a sender, approved emails wait in the outbox (the cockpit shows them).
 * Every email goes out in our one branded frame (src/server/email-layout.ts) unless it asks for layout "plain".
 */
export type { Mail, Mailer } from "@/providers/email";

export function mailerFromEnv(env: Env = process.env) {
  const m = providerMailer(env);
  return m ? withBrandedLayout(m) : null;
}
