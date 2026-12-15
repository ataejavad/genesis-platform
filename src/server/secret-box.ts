import { createCipheriv, createDecipheriv, createHash, randomBytes } from "node:crypto";

/*
 * Tokens of a company's connected apps (Gmail, Slack) are sealed before they touch the database: AES-256-GCM with a key
 * from CONNECTOR_SECRET (falls back to BETTER_AUTH_SECRET). Changing the secret means companies sign in to the app again.
 */
const key = () => createHash("sha256").update(process.env.CONNECTOR_SECRET ?? process.env.BETTER_AUTH_SECRET ?? "genesis-dev-only").digest();

export function seal(plain: string) {
  const iv = randomBytes(12);
  const c = createCipheriv("aes-256-gcm", key(), iv);
  const body = Buffer.concat([c.update(plain, "utf8"), c.final()]);
  return `v1.${iv.toString("base64url")}.${c.getAuthTag().toString("base64url")}.${body.toString("base64url")}`;
}

export function unseal(sealed: string) {
  const [v, iv, tag, body] = sealed.split(".");
  if (v !== "v1" || !iv || !tag || !body) throw new Error("not a sealed secret");
  const d = createDecipheriv("aes-256-gcm", key(), Buffer.from(iv, "base64url"));
  d.setAuthTag(Buffer.from(tag, "base64url"));
  return Buffer.concat([d.update(Buffer.from(body, "base64url")), d.final()]).toString("utf8");
}
